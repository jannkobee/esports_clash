<?php
namespace Tests\Feature;

use App\Models\{EvolutionRun, User};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class EvolutionReportSeparationTest extends TestCase {
    use RefreshDatabase;

    public function test_live_reload_client_renders_only_in_local_development(): void {
        config(['app.dev_vite_url' => 'http://localhost:8088']);
        $this->get('/login')->assertOk()->assertDontSee('http://localhost:8088/@vite/client', false);
        $this->app->instance('env', 'local');
        $this->get('/login')->assertOk()->assertSee('src="http://localhost:8088/@vite/client"', false);
    }

    public function test_ml_archives_and_downloads_require_owner_access(): void {
        $run = EvolutionRun::create(['id' => (string) Str::uuid(), 'plan' => []]);
        $paths = ['/evolution/ml/reports', '/evolution/runs/'.$run->id.'/download'];
        foreach ($paths as $path) $this->get($path)->assertRedirect('/login');
        $this->actingAs(User::factory()->create());
        foreach ($paths as $path) $this->get($path)->assertForbidden();
    }

    public function test_ml_archive_paginates_and_downloads_without_retired_navigation(): void {
        $this->actingAs(User::factory()->create(['is_evolution_admin' => true]));
        for ($i = 0; $i < 21; $i++) {
            $run = EvolutionRun::create(['id' => (string) Str::uuid(), 'status' => 'completed', 'plan' => ['version' => 4, 'domain' => 'parameter'],
                'progress' => ['stage' => 'ML-only-evidence'], 'result' => []]);
        }
        $this->get('/evolution/ml/reports')->assertOk()->assertSee('ML-only-evidence')->assertSee('Page 1 of 2')
            ->assertHeader('Cache-Control', 'no-store, private')->assertDontSee('3D GENERATION')->assertDontSee('ASSET PREPARATION');
        $this->get('/evolution/ml/reports?page=2')->assertOk()->assertSee('Page 2 of 2');
        $this->get('/evolution/runs/'.$run->id.'/download')->assertOk()->assertJsonPath('progress.stage', 'ML-only-evidence')
            ->assertHeader('Content-Disposition', 'attachment; filename="learning-report-'.$run->id.'.json"');
    }

    public function test_retired_asset_routes_commands_and_schedules_stay_removed_without_dropping_history(): void {
        $id = (string) Str::uuid();
        DB::table('avatar_evolution_runs')->insert(['id' => $id, 'avatar_id' => 'c_invoker', 'status' => 'review', 'plan' => '{}']);
        $this->actingAs(User::factory()->create(['is_evolution_admin' => true]));
        foreach (['/evolution/avatars', '/evolution/avatars/reports', '/evolution/avatars/trellis', '/evolution/avatars/preparation',
            '/evolution/registry/avatars', '/evolution/battlefield', '/api/v1/avatar-visuals', '/api/v1/evolution/avatar-pipeline'] as $path) {
            $this->get($path)->assertNotFound();
        }
        $this->delete('/evolution/reports/generation/'.$id)->assertNotFound();
        $this->post('/evolution/avatar-jobs/generation/'.$id.'/cancel')->assertNotFound();
        $this->assertDatabaseHas('avatar_evolution_runs', ['id' => $id, 'status' => 'review']);
        $this->artisan('list', ['--raw' => true])->doesntExpectOutputToContain('avatars:')->doesntExpectOutputToContain('trellis:')->assertSuccessful();
        $schedule = app(\Illuminate\Console\Scheduling\Schedule::class);
        foreach ($schedule->events() as $event) {
            $this->assertDoesNotMatchRegularExpression('/avatars:|trellis:/', $event->command ?? '');
        }
    }
}
