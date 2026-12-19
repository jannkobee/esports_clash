<?php
namespace Tests\Feature;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class GameContentTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_catalog_retains_the_seeded_snapshot(): void
    {
        $this->assertDatabaseCount('game_contents', 284);
        $snapshot = $this->getJson('/api/v1/game-content')->assertOk()->assertJsonCount(284, 'records')->json();
        $this->assertSame(hash('sha256', $snapshot['canonical_records']), $snapshot['hash']);
        $this->assertSame(json_decode($snapshot['canonical_records'], true), $snapshot['records']);
    }

    public function test_existing_catalog_images_remain_readable_by_hash(): void
    {
        Storage::fake('local');
        // Real PNG bytes avoid relying on an optional GD extension in the test runner.
        $bytes=base64_decode('iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAABPSURBVFhHxcihAQAwCMAwTufzcUB8J2Iys/u+ImpEjagRNaJG1IgaUSNqRI2oETWiRtSIGlEjakSNqBE1okbUiBpRI2pEjagRNaJG1IjYAZuT/GoDbWjGAAAAAElFTkSuQmCC');
        $image = hash('sha256', $bytes).'.png';
        Storage::disk('local')->put('catalog-images/'.$image, $bytes);
        $this->get('/api/v1/game-content/images/'.$image)->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->get('/api/v1/game-content/images/not-a-hash.png')->assertNotFound();
    }
}
