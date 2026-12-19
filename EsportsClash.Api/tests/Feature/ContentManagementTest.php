<?php
namespace Tests\Feature;
use App\Models\{ManagedContent,User};
use App\Services\ContentManagementService as Content;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class ContentManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_even_owners_cannot_open_or_write_retired_editors(): void
    {
        $this->actingAs(User::factory()->create(['is_evolution_admin' => true]));
        $id = Str::uuid();
        foreach (['catalog/item', 'catalog/skill', 'management/avatar', 'management/item'] as $path) {
            $url = '/evolution/'.$path;
            $this->get($url)->assertNotFound();
            $this->get("$url/create")->assertNotFound();
            $this->get("$url/$id/edit")->assertNotFound();
            $this->post($url)->assertNotFound();
            $this->put("$url/$id")->assertNotFound();
            if (str_starts_with($path, 'catalog/')) {
                $this->delete("$url/$id")->assertNotFound();
                $this->post("$url/$id/restore")->assertNotFound();
                $this->post("$url/$id/assign")->assertNotFound();
            } else {
                $this->post("$url/import")->assertNotFound();
                $this->post("$url/$id/action")->assertNotFound();
            }
        }
    }

    public function test_saved_designs_remain_exportable_only_by_the_owner(): void
    {
        $owner = User::factory()->create(['is_evolution_admin' => true]);
        $service = app(Content::class);
        foreach (['avatar' => 45, 'item' => 49] as $kind => $count) {
            $this->assertSame($count, $service->import($kind, $owner->id));
            $entry = ManagedContent::where('kind', $kind)->firstOrFail();
            $payload = $entry->payload;
            $payload['designBrief']['appearancePrompt'] = 'Saved amber design';
            $entry->update(['payload' => $payload]);
            $this->assertSame(0, $service->import($kind, $owner->id));
            $url = "/evolution/management/$kind/$entry->id/download";
            $this->actingAs(User::factory()->create())->get($url)->assertForbidden();
            $this->actingAs($owner)->get($url.'?format=prompt')->assertOk()->assertSee('Saved amber design');
            $export = $this->get($url)->assertOk()->streamedContent();
            $this->assertSame($payload, json_decode($export, true)['payload']);
            $this->get("/evolution/management/$kind/$entry->id/edit")->assertNotFound();
        }
        $this->assertDatabaseCount('managed_content_revisions', 94);
    }
}
