<?php
namespace App\Services;

use App\Models\{EvolutionRun, BalanceReview};
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ReportDeletionService {
    public const MODELS = ['ml' => EvolutionRun::class];

    public function canDelete(string $type, string $status): bool {
        return $type === 'ml' && !in_array($status, ['queued', 'running', 'stopping', 'paused_resource', 'paused_budget'], true);
    }

    public function delete(string $type, array $ids): void {
        abort_unless(isset(self::MODELS[$type]), 404);
        sort($ids);
        DB::transaction(function () use ($type, $ids) {
            // Validate every locked row before changing any row.
            $runs = [];
            foreach ($ids as $id) {
                $run = EvolutionRun::lockForUpdate()->findOrFail($id);
                if (!$this->canDelete($type, $run->status)) {
                    throw ValidationException::withMessages(['report' => 'Stop or cancel active jobs before deleting reports. Nothing in this selection was deleted.']);
                }
                if (BalanceReview::where('run_id', $id)->where('status', 'open')->exists()) {
                    throw ValidationException::withMessages(['report' => 'Resolve this study\'s open balance review before deleting its report.']);
                }
                if (!in_array($run->plan['version'] ?? 0, [3, 4], true) && $run->status === 'completed' && !BalanceReview::where('run_id', $id)->exists()) {
                    throw ValidationException::withMessages(['report' => 'The completed study is still creating its review. Wait for that review before deleting its report.']);
                }
                $runs[] = $run;
            }
            foreach ($runs as $run) {
                $run->update(['progress' => [], 'result' => null, 'error' => null, 'plan' => ['report_deleted' => true]]);
                $run->delete();
                DB::table('evolution_audits')->where('subject_id', $run->id)->update(['details' => '{}']);
            }
        });
    }
}
