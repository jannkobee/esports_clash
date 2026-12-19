<?php

namespace App\Services;

use App\Models\FpsBalanceRevision;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Owner balance revisions for the live FPS engine.
 *
 * The field registry is exported from the engine (`node scripts/export-fps-balance.mjs` in EsportsClash.Web) to
 * resources/game/fps-balance-registry.json. Canonicalisation and hashing mirror `fpsBalance.ts` exactly: sorted
 * keys, integers rounded, other numbers rounded to 4 decimals the way JavaScript's Math.round does, values equal
 * to the default dropped, and SHA-256 of the compact JSON. The worker's engine re-hashes the overrides and refuses
 * a match whose hash differs, so the two must stay in step.
 */
class FpsBalanceService
{
    private ?array $fields = null;

    /** @return array<string,array> field key => registry entry */
    public function registry(): array
    {
        if ($this->fields === null) {
            $data = json_decode(file_get_contents(resource_path('game/fps-balance-registry.json')), true, 512, JSON_THROW_ON_ERROR);
            $this->fields = [];
            foreach ($data['fields'] as $field) $this->fields[$field['key']] = $field;
        }
        return $this->fields;
    }

    /** JavaScript's Math.round(v * 1e4) / 1e4 for the non-negative values the registry allows. */
    private function round4(float $v): float { return floor($v * 1e4 + 0.5) / 1e4; }

    private function plain(float|int $v): float|int
    {
        return is_float($v) && floor($v) === $v && abs($v) < 1e15 ? (int) $v : $v;
    }

    /**
     * Validate and canonicalise overrides. Numeric strings (form input) are accepted.
     * @return array{0: array<string,int|float|string>, 1: string[]}
     */
    public function normalize(array $input): array
    {
        $fields = $this->registry();
        $out = [];
        $errors = [];
        ksort($input, SORT_STRING);
        foreach ($input as $key => $raw) {
            $field = $fields[$key] ?? null;
            if (!$field) { $errors[] = "Unknown field $key."; continue; }
            if (isset($field['options'])) {
                if (!is_string($raw) || !in_array($raw, $field['options'], true)) { $errors[] = "$key must be one of ".implode(', ', $field['options']).'.'; continue; }
                $value = $raw;
            } else {
                if (is_string($raw)) $raw = trim($raw);
                if (!is_numeric($raw) || !is_finite((float) $raw)) { $errors[] = "$key must be a number."; continue; }
                $v = (float) $raw;
                $value = !empty($field['integer']) ? (int) floor($v + 0.5) : $this->plain($this->round4($v));
                if ((isset($field['min']) && $value < $field['min']) || (isset($field['max']) && $value > $field['max'])) {
                    $errors[] = "{$field['label']} must be between {$field['min']} and {$field['max']}."; continue;
                }
            }
            $default = is_string($field['default']) ? $field['default'] : $this->plain($field['default']);
            if ($value !== $default) $out[$key] = $value;
        }
        return [$out, $errors];
    }

    public function canonical(array $overrides): string
    {
        ksort($overrides, SORT_STRING);
        return json_encode((object) $overrides, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    }

    /** '' for the built-in rules. */
    public function hash(array $overrides): string
    {
        return $overrides ? hash('sha256', $this->canonical($overrides)) : '';
    }

    public function published(): ?FpsBalanceRevision
    {
        return FpsBalanceRevision::where('status', 'published')->orderByDesc('published_at')->orderByDesc('id')->first();
    }

    /** The pinned form for a new match plan; null keeps the built-in rules. */
    public function pinForAllocation(): ?array
    {
        return $this->published()?->pin();
    }

    public function createDraft(string $label, ?string $notes, array $overrides, ?FpsBalanceRevision $parent, int $actor): FpsBalanceRevision
    {
        [$canonical, $errors] = $this->normalize($overrides);
        if ($errors) throw ValidationException::withMessages(['overrides' => $errors]);
        return FpsBalanceRevision::create([
            'parent_id' => $parent?->id, 'label' => $label, 'notes' => $notes, 'overrides' => (object) $canonical,
            'hash' => $this->hash($canonical), 'status' => 'draft', 'created_by' => $actor,
        ]);
    }

    /**
     * Make a revision the rules of every match allocated from now on. Publishing an earlier revision is the
     * rollback. Allocated matches keep the revision copied into their plan.
     */
    public function publish(FpsBalanceRevision $revision, int $actor): FpsBalanceRevision
    {
        [$canonical, $errors] = $this->normalize($revision->overrides ?? []);
        if ($errors || $this->hash($canonical) !== $revision->hash)
            throw ValidationException::withMessages(['revision' => 'This revision no longer matches the engine\'s fields. Save it again as a new draft.']);
        return DB::transaction(function () use ($revision, $actor) {
            FpsBalanceRevision::where('status', 'published')->whereKeyNot($revision->id)->lockForUpdate()->get()
                ->each(fn ($old) => $old->update(['status' => 'retired', 'retired_at' => now()]));
            $revision->update(['status' => 'published', 'published_at' => now(), 'published_by' => $actor, 'retired_at' => null]);
            return $revision;
        });
    }

    /** Return to the built-in rules for future matches. */
    public function unpublish(): void
    {
        FpsBalanceRevision::where('status', 'published')->get()->each(fn ($old) => $old->update(['status' => 'retired', 'retired_at' => now()]));
    }

    /** Field-by-field changes from `before` to `after` (both sparse overrides). */
    public function diff(array $before, array $after): array
    {
        $fields = $this->registry();
        $keys = array_unique([...array_keys($before), ...array_keys($after)]);
        sort($keys, SORT_STRING);
        $rows = [];
        foreach ($keys as $key) {
            $default = $fields[$key]['default'] ?? null;
            $from = $before[$key] ?? $default;
            $to = $after[$key] ?? $default;
            if ($from == $to) continue;
            $rows[] = ['key' => $key, 'label' => $fields[$key]['label'] ?? $key, 'unit' => $fields[$key]['unit'] ?? '', 'from' => $from, 'to' => $to, 'default' => $default];
        }
        return $rows;
    }

    /**
     * Fields grouped for the editor: guns by weapon, the rest by group.
     * @return array<string,array<string,array>> section => field key => field
     */
    public function sections(): array
    {
        $sections = [];
        foreach ($this->registry() as $key => $field) {
            $section = $field['group'] === 'guns' ? 'gun:'.explode('.', $key)[1] : $field['group'];
            $sections[$section][$key] = $field;
        }
        return $sections;
    }

    /** Readable section titles (gun names come from the engine's own labels). */
    public function sectionTitle(string $section): string
    {
        if (str_starts_with($section, 'gun:')) {
            $id = substr($section, 4);
            $label = $this->registry()["weapon.$id.damage"]['label'] ?? $id;
            return preg_replace('/ damage$/', '', $label)." ($id)";
        }
        return ['knife' => 'Knife', 'utility' => 'Utility', 'armor' => 'Armour and kits', 'economy' => 'Economy',
            'objective' => 'Plant, defuse and device', 'round' => 'Round clocks', 'movement' => 'Movement'][$section] ?? ucfirst($section);
    }
}
