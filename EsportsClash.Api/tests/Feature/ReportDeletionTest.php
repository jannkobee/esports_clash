<?php
namespace Tests\Feature;

use App\Models\{User, EvolutionRun};
use App\Services\ReportDeletionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class ReportDeletionTest extends TestCase {
    use RefreshDatabase;

    private function fixtureRun(string $status): EvolutionRun {
        return EvolutionRun::create(['id' => (string) Str::uuid(), 'status' => $status,
            'plan' => ['version' => 4], 'progress' => ['stage' => 'private_report'], 'result' => ['score' => 1], 'error' => 'old diagnostic']);
    }

    public function test_owner_can_redact_ml_report_without_removing_run_identity(): void {
        $run = $this->fixtureRun('failed');
        $this->actingAs(User::factory()->create(['is_evolution_admin' => true]));
        $this->delete('/evolution/reports/ml/'.$run->id)->assertRedirect(route('evolution.reports'));
        $this->assertNull(EvolutionRun::find($run->id));
        $record = EvolutionRun::withTrashed()->findOrFail($run->id);
        $this->assertSame([], $record->progress);
        $this->assertNull($record->result);
        $this->assertNull($record->error);
        $this->assertSame(['report_deleted' => true], $record->plan);
        $this->get('/evolution/runs/'.$run->id.'/download')->assertNotFound();
    }

    public function test_active_ml_reports_and_nonowners_remain_protected(): void {
        $run = $this->fixtureRun('running');
        $this->actingAs(User::factory()->create());
        $this->delete('/evolution/reports/ml/'.$run->id)->assertForbidden();
        $this->actingAs(User::factory()->create(['is_evolution_admin' => true]));
        foreach (['queued', 'running', 'stopping', 'paused_resource', 'paused_budget'] as $status) {
            $run->update(['status' => $status]);
            $this->delete('/evolution/reports/ml/'.$run->id)->assertSessionHasErrors('report');
            $this->assertNotNull($run->fresh()->result);
        }
    }

    public function test_mixed_report_selection_fails_atomically(): void {
        $finished = $this->fixtureRun('failed');
        $active = $this->fixtureRun('running');
        try {
            app(ReportDeletionService::class)->delete('ml', [$finished->id, $active->id]);
            $this->fail('An active run must prevent the whole selection.');
        } catch (\Illuminate\Validation\ValidationException) {
            $this->assertNotNull($finished->fresh()->result);
            $this->assertNotNull($active->fresh()->result);
            $this->assertDatabaseCount('evolution_runs', 2);
        }
    }
}
