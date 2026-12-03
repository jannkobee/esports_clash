<?php
namespace App\Services;

use App\Models\OnlineMatch;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\{Cache, DB};
use Illuminate\Support\Str;

/** Owner-only observations. Never repairs matches, dispatches jobs or changes learned state. */
class OwnerConsoleService
{
    public const STATUSES = ['allocated', 'running', 'completed', 'failed', 'cancelled'];

    public function overview(): array
    {
        $pulse = Cache::remember('owner-console:pulse:v1', 15, function () {
            $counts = DB::table('online_matches')->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status')->all();
            $blocked = DB::table('online_matches')->whereIn('status', ['allocated', 'running'])
                ->whereNull('result')->where('plan->fps->simulation_version', 5)->whereNotIn('plan->fps->map_id', OnlineService::FPS_LIVE_MAPS)
                ->count();
            return ['counts' => $counts, 'blocked' => $blocked, 'clubs' => DB::table('online_clubs')->count(),
                'human_clubs' => DB::table('online_clubs')->where('is_bot', false)->count(),
                'pending_jobs' => DB::table('jobs')->count(),
                'auctions' => DB::table('club_auctions')->where('status', 'open')->where('closes_at', '>', now())->count(),
                'observed_at' => now()->toIso8601String()];
        });
        // Read only the newest failures by primary key. Never scan the full exception archive.
        $failures = DB::table('failed_jobs')->orderByDesc('id')->limit(6)->get(['id', 'payload', 'exception', 'failed_at'])->map(function ($row) {
            $payload = json_decode($row->payload, true);
            $job = is_string($payload['displayName'] ?? null) ? Str::afterLast($payload['displayName'], '\\') : 'Background job';
            return ['id' => $row->id, 'job' => Str::limit($job, 65), 'at' => $row->failed_at,
                'reason' => str_contains($row->exception, 'HTTP request returned status code 422')
                    ? 'Worker rejected an allocation or pinned version.' : 'Background task failed. Server logs contain the diagnostic details.'];
        });
        return [...$pulse, 'recent' => $this->matchQuery()->orderByDesc('updated_at')->orderByDesc('id')->limit(6)->get()->map(fn ($m) => $this->matchSummary($m)),
            'failures' => $failures, 'learning' => $this->learning()];
    }

    public function matchQuery()
    {
        // Explicit projection keeps recorded results and large reports out of list queries.
        return OnlineMatch::query()->select(['id', 'status', 'plan', 'error', 'started_at', 'completed_at', 'updated_at'])
            ->selectRaw('CASE WHEN result IS NULL THEN 0 ELSE 1 END as has_result');
    }

    public function matchSummary(OnlineMatch $match): array
    {
        $plan = $match->plan ?? [];
        $version = $plan['fps']['simulation_version'] ?? null;
        $map = $plan['fps']['map_id'] ?? 'unrecorded';
        $reason = null;
        if (in_array($match->status, ['allocated', 'running'], true) && !$match->getAttribute('has_result') && $version === 5 && !in_array($map, OnlineService::FPS_LIVE_MAPS, true)) {
            $reason = 'This map is disabled for the current live worker. The original allocation is retained.';
        } elseif ($match->error) {
            $reason = 'The worker recorded an error. Review the server logs before changing this allocation.';
        }
        $club = function (string $side) use ($plan): string {
            $value = $plan['clubs'][$side] ?? ucfirst($side).' team';
            return Str::limit(is_array($value) ? ($value['name'] ?? ucfirst($side).' team') : (string) $value, 100);
        };
        // Deliberately project fields rather than serializing plan, DNA or learner payloads.
        return ['id' => $match->id, 'blue' => $club('blue'), 'red' => $club('red'), 'status' => $match->status,
            'map' => (string) $map, 'version' => $version, 'reason' => $reason,
            'competition' => Str::limit((string) ($plan['fixture']['competition'] ?? 'Exhibition'), 120),
            'kickoff' => $plan['fixture']['kickoff_at'] ?? null, 'updated_at' => $match->updated_at,
            'started_at' => $match->started_at, 'completed_at' => $match->completed_at];
    }

    public function learning(): array
    {
        $status = ['state' => 'unknown', 'label' => 'Not observed', 'reason' => 'The learning heartbeat is not available to this console.', 'at' => null, 'completed' => null];
        $path = config('automatic_learning.heartbeat_path');
        $bytes = is_string($path) && is_file($path) ? @file_get_contents($path, false, null, 0, 8193) : false;
        try {
            $h = $bytes !== false && strlen($bytes) <= 8192 ? json_decode($bytes, true, 16, JSON_THROW_ON_ERROR) : null;
            if (is_array($h) && is_string($h['at'] ?? null)
                && preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/D', $h['at'])
                && array_key_exists('paused', $h) && ($h['paused'] === null || is_string($h['paused']))) {
                $at = CarbonImmutable::parse($h['at']);
                $age = now()->timestamp - $at->timestamp;
                if ($age > 120 || $age < -30) {
                    $status = ['state' => 'stale', 'label' => 'Heartbeat stale', 'reason' => 'A current heartbeat is needed to confirm learning status.', 'at' => $at, 'completed' => null];
                } else {
                    $reasons = ['missing-telemetry' => 'Waiting for required host telemetry.', 'host-health' => 'Host telemetry or application health is below the required threshold.',
                        'manual' => 'Paused by the owner.', 'memory' => 'Waiting for available memory.', 'disk' => 'Waiting for available disk space.', 'model-incompatible' => 'A model compatibility review is required.'];
                    $paused = $h['paused'] ?? null;
                    $status = ['state' => $paused === null ? 'running' : 'paused', 'label' => $paused === null ? 'Running' : 'Paused',
                        'reason' => $paused === null ? 'The worker reports an active learning loop.' : ($reasons[$paused] ?? 'The worker reports a pause.'),
                        'at' => $at, 'completed' => is_int($h['completed'] ?? null) && $h['completed'] >= 0 ? $h['completed'] : null];
                }
            }
        } catch (\Throwable) { /* Malformed or unreadable telemetry must never look healthy. */ }
        try {
            $bundle = app(AutomaticLearningBundle::class)->approved();
            $status['model'] = $bundle ? 'Approved bundle' : 'Built-in defaults';
            $status['digest'] = $bundle['sha256'] ?? null;
        } catch (\Throwable) {
            $status['model'] = 'Approval unavailable'; $status['digest'] = null;
        }
        return $status;
    }
}
