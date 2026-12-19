<?php
namespace Tests\Feature;

use App\Models\{OnlineMatch, User};
use App\Services\OwnerConsoleService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{DB, Http, Queue};
use Illuminate\Support\Str;
use Tests\TestCase;

class OwnerConsoleTest extends TestCase
{
    use RefreshDatabase;
    private string $heartbeat;
    protected function setUp(): void
    {
        parent::setUp();
        Queue::fake(); Http::fake();
        $this->heartbeat = sys_get_temp_dir().'/owner-heartbeat-'.Str::uuid().'.json';
        config(['automatic_learning.heartbeat_path' => $this->heartbeat]);
    }
    protected function tearDown(): void
    {
        if (is_file($this->heartbeat)) unlink($this->heartbeat);
        parent::tearDown();
    }
    private function owner(): User
    {
        $owner = User::factory()->create(['is_evolution_admin' => true]);
        $this->actingAs($owner); return $owner;
    }
    private function matchRow(string $map = 'fontessa', string $status = 'allocated'): OnlineMatch
    {
        $user = User::factory()->create();
        return OnlineMatch::create(['id' => (string) Str::uuid(), 'blue_user_id' => $user->id, 'red_user_id' => $user->id,
            'status' => $status, 'plan_hash' => str_repeat('a',64), 'plan' => [
                'clubs' => ['blue' => ['name' => '<script>Club</script>'], 'red' => 'Fixture visitors'],
                'fps' => ['simulation_version' => 5, 'map_id' => $map],
                'fps_identity' => ['private_dna' => 'NEVER-RENDER-DNA'], 'fps_learning' => ['private_model' => 'NEVER-RENDER-MODEL']]]);
    }
    public function test_every_console_page_requires_the_owner(): void
    {
        $match = $this->matchRow();
        $paths = ['/evolution/overview','/evolution/matches','/evolution/matches/'.$match->id,'/evolution/learning'];
        foreach ($paths as $p) $this->get($p)->assertRedirect('/login');
        $this->actingAs(User::factory()->create());
        foreach ($paths as $p) $this->get($p)->assertForbidden();
    }
    public function test_overview_uses_recorded_counts_and_preserves_allocation_and_privacy(): void
    {
        $this->owner(); $a=$this->matchRow('spillway'); $b=$this->matchRow('fontessa','running');
        $before=$a->refresh()->getRawOriginal();
        file_put_contents($this->heartbeat,json_encode(['at'=>now()->toIso8601String(),'paused'=>'missing-telemetry','completed'=>12]));
        $this->get('/evolution/overview')->assertOk()->assertSee('Your circuit, at a glance.')
            ->assertSee('1 matches on disabled maps')->assertSee('Waiting for required host telemetry.')
            ->assertSee('&lt;script&gt;Club&lt;/script&gt;',false)->assertDontSee('NEVER-RENDER-DNA')->assertDontSee('NEVER-RENDER-MODEL')
            ->assertHeader('Cache-Control','no-store, private');
        $pulse=app(OwnerConsoleService::class)->overview();
        $this->assertSame(1,(int)$pulse['counts']['running']); $this->assertSame(1,$pulse['blocked']);
        $this->assertSame($before,$a->fresh()->getRawOriginal());
        $this->assertDatabaseCount('evolution_runs',0); Queue::assertNothingPushed(); Http::assertNothingSent();
    }
    public function test_match_filters_and_pagination_survive_inspection(): void
    {
        $this->owner();
        for($i=0;$i<21;$i++) $this->matchRow('spillway');
        $other=$this->matchRow('fontessa','completed');
        $this->get('/evolution/matches?status=allocated&map=spillway')->assertOk()->assertSee('Next')
            ->assertSee('status=allocated',false)->assertSee('map=spillway',false)->assertDontSee(route('owner.match',$other->id),false);
        $this->get('/evolution/matches?status=allocated&map=spillway&page=2')->assertOk()->assertSee('Page 2')->assertSee('Previous');
        $this->get('/evolution/matches?status=completed&id='.$other->id)->assertOk()->assertSee(route('owner.match',$other->id),false)->assertDontSee('Next →');
        $this->get('/evolution/matches?status=invalid')->assertSessionHasErrors('status');
        $this->get('/evolution/matches?map=invalid')->assertSessionHasErrors('map');
        $this->get('/evolution/matches?id=invalid')->assertSessionHasErrors('id');
    }
    public function test_inspection_explains_a_disabled_map_without_exposing_plan_or_mutating_it(): void
    {
        $this->owner(); $match=$this->matchRow('spillway'); $original=$match->refresh()->getRawOriginal();
        $this->get('/evolution/matches/'.$match->id)->assertOk()->assertSee('This map is disabled')
            ->assertSee('original allocation is retained')->assertDontSee('NEVER-RENDER-DNA')->assertDontSee('NEVER-RENDER-MODEL');
        $this->assertSame($original,$match->fresh()->getRawOriginal());
    }
    public function test_recorded_replays_on_a_disabled_map_are_not_reported_as_worker_blocked(): void
    {
        $this->owner(); $match=$this->matchRow('spillway','running');
        $match->update(['result'=>['report'=>['format'=>'MR15_TACTICAL_FPS']]]);
        $pulse=app(OwnerConsoleService::class)->overview();
        $this->assertSame(0,$pulse['blocked']);
        $this->get('/evolution/matches/'.$match->id)->assertOk()->assertDontSee('This map is disabled');
    }
    public function test_learning_distinguishes_missing_stale_malformed_paused_and_running_heartbeats(): void
    {
        $this->owner();
        $this->get('/evolution/learning')->assertOk()->assertSee('Not observed')->assertSee('Built-in defaults');
        foreach (['', 'tomorrow'] as $badTime) {
            file_put_contents($this->heartbeat,json_encode(['at'=>$badTime,'paused'=>null]));
            $this->assertSame('unknown',app(OwnerConsoleService::class)->learning()['state']);
        }
        file_put_contents($this->heartbeat,json_encode(['at'=>now()->toIso8601String()]));
        $this->assertSame('unknown',app(OwnerConsoleService::class)->learning()['state']);
        file_put_contents($this->heartbeat,'not JSON');
        $this->assertSame('unknown',app(OwnerConsoleService::class)->learning()['state']);
        file_put_contents($this->heartbeat,json_encode(['at'=>now()->subMinutes(3)->toIso8601String(),'paused'=>null]));
        $this->get('/evolution/learning')->assertSee('Heartbeat stale')->assertDontSee('reports an active learning loop');
        file_put_contents($this->heartbeat,json_encode(['at'=>now()->toIso8601String(),'paused'=>'manual','completed'=>3]));
        $this->get('/evolution/learning')->assertSee('Paused by the owner.');
        file_put_contents($this->heartbeat,json_encode(['at'=>now()->toIso8601String(),'paused'=>null,'completed'=>4]));
        $this->get('/evolution/learning')->assertSee('Running')->assertSee('active learning loop');
        $this->assertSame(4,app(OwnerConsoleService::class)->learning()['completed']);
    }
    public function test_failures_are_bounded_and_do_not_render_payload_or_exception_secrets(): void
    {
        $this->owner();
        for($i=0;$i<9;$i++) DB::table('failed_jobs')->insert(['uuid'=>(string)Str::uuid(),'connection'=>'database','queue'=>'default',
            'payload'=>json_encode(['displayName'=>'App\\Jobs\\PollOnlineMatch','data'=>['command'=>'SECRET-PAYLOAD']]),
            'exception'=>'Illuminate\\Http\\Client\\RequestException: HTTP request returned status code 422: SECRET-EXCEPTION','failed_at'=>now()]);
        $response=$this->get('/evolution/overview')->assertOk()->assertSee('Worker rejected an allocation')
            ->assertDontSee('SECRET-PAYLOAD')->assertDontSee('SECRET-EXCEPTION');
        $this->assertCount(6,app(OwnerConsoleService::class)->overview()['failures']);
    }
    public function test_navigation_keeps_studies_and_retires_legacy_editors(): void
    {
        $this->owner();
        $this->get('/evolution/overview')->assertOk()->assertSee('Advanced')
            ->assertDontSee('Legacy items')->assertDontSee('Legacy skills')->assertDontSee('Legacy design drafts')
            ->assertDontSee('/evolution/catalog/')->assertDontSee('/evolution/management/')
            ->assertSee('Offline study controls')->assertSee('Study reports')->assertSee('Game-mode compatibility')
            ->assertSee(route('world.dashboard'),false)->assertSee(route('owner.learning'),false);
        $this->get('/evolution')->assertOk()->assertSee('Machine learning reports');
        $this->get('/evolution/ml/reports')->assertOk();
        $this->get('/evolution/game-modes')->assertOk();
        $this->get('/evolution/matches/'.Str::uuid())->assertNotFound();
    }
}
