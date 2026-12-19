<?php

namespace App\Http\Controllers;

use App\Models\FpsBalanceRevision;
use App\Services\FpsBalanceService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;

/** Owner balance editor: drafts, diffs, private test matches, publishing and rollback. */
class FpsBalanceController extends Controller
{
    public function index(FpsBalanceService $balance)
    {
        $published = $balance->published();
        $revisions = FpsBalanceRevision::orderByDesc('id')->paginate(25);
        return view('evolution.balance.index', [
            'published' => $published,
            'publishedDiff' => $published ? $balance->diff([], $published->overrides ?? []) : [],
            'revisions' => $revisions,
            'sections' => array_map(fn ($s) => $balance->sectionTitle($s), array_combine(array_keys($balance->sections()), array_keys($balance->sections()))),
        ]);
    }

    public function edit(Request $request, FpsBalanceService $balance)
    {
        $base = $request->query('base') ? FpsBalanceRevision::findOrFail((int) $request->query('base')) : $balance->published();
        $sections = $balance->sections();
        $section = $request->query('section', array_key_first($sections));
        abort_unless(isset($sections[$section]), 404);
        $overrides = $base?->overrides ?? [];
        return view('evolution.balance.edit', [
            'base' => $base, 'section' => $section, 'sectionTitle' => $balance->sectionTitle($section),
            'fields' => $sections[$section], 'values' => $overrides,
            'sectionTitles' => array_combine(array_keys($sections), array_map(fn ($s) => $balance->sectionTitle($s), array_keys($sections))),
        ]);
    }

    public function store(Request $request, FpsBalanceService $balance)
    {
        $data = $request->validate([
            'label' => 'required|string|max:120', 'notes' => 'nullable|string|max:2000',
            'base' => 'nullable|integer|exists:fps_balance_revisions,id', 'section' => 'required|string',
            'values' => 'array', 'values.*' => 'nullable',
        ]);
        $sections = $balance->sections();
        abort_unless(isset($sections[$data['section']]), 422);
        $base = isset($data['base']) ? FpsBalanceRevision::find($data['base']) : null;
        // Start from the base revision, then replace this section's fields with the submitted values.
        $overrides = $base?->overrides ?? [];
        foreach (array_keys($sections[$data['section']]) as $key) {
            unset($overrides[$key]);
            $submitted = $data['values'][str_replace('.', '__', $key)] ?? null;
            if ($submitted !== null && $submitted !== '') $overrides[$key] = $submitted;
        }
        $revision = $balance->createDraft($data['label'], $data['notes'] ?? null, $overrides, $base, $request->user()->id);
        return redirect()->route('fps-balance.show', $revision)->with('status', 'Draft saved. Test it in a private match before publishing.');
    }

    public function show(FpsBalanceRevision $revision, FpsBalanceService $balance)
    {
        $published = $balance->published();
        return view('evolution.balance.show', [
            'revision' => $revision, 'published' => $published,
            'againstPublished' => $balance->diff($published?->overrides ?? [], $revision->overrides ?? []),
            'againstParent' => $revision->parent ? $balance->diff($revision->parent->overrides ?? [], $revision->overrides ?? []) : null,
            'againstBuiltIn' => $balance->diff([], $revision->overrides ?? []),
        ]);
    }

    /** Opens a private Fontessa exhibition in the game with this revision and the published one as baseline. */
    public function test(FpsBalanceRevision $revision)
    {
        $payload = URL::temporarySignedRoute('fps-balance.payload', now()->addHours(2), ['revision' => $revision->id]);
        return redirect()->away(rtrim(config('game_bootstrap.game_url'), '/').'/#fps-simulation?balance='.rawurlencode($payload));
    }

    public function publish(Request $request, FpsBalanceRevision $revision, FpsBalanceService $balance)
    {
        $request->validate(['confirm' => 'accepted']);
        $balance->publish($revision, $request->user()->id);
        return redirect()->route('fps-balance.index')->with('status', "Revision #{$revision->id} is now used by every match allocated from now on. Allocated matches keep their pinned rules.");
    }

    public function unpublish(Request $request, FpsBalanceService $balance)
    {
        $request->validate(['confirm' => 'accepted']);
        $balance->unpublish();
        return redirect()->route('fps-balance.index')->with('status', 'New matches use the built-in rules. Allocated matches keep their pinned rules.');
    }

    /** Signed, read-only payload for the game's private test match (no account needed; the signature expires). */
    public function payload(FpsBalanceRevision $revision, FpsBalanceService $balance)
    {
        $published = $balance->published();
        return response()->json(['data' => [
            'revision' => ['id' => $revision->id, 'label' => $revision->label, 'status' => $revision->status] + $revision->pin(),
            'baseline' => $published && $published->id !== $revision->id
                ? ['id' => $published->id, 'label' => $published->label, 'status' => 'published'] + $published->pin()
                : ['id' => null, 'label' => 'Built-in rules', 'status' => 'built-in', 'hash' => '', 'overrides' => (object) []],
            'diff' => $balance->diff($published?->overrides ?? [], $revision->overrides ?? []),
        ]])->header('Cache-Control', 'no-store');
    }
}
