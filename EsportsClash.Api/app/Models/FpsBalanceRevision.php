<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** An owner balance revision (append-only; see the migration). */
class FpsBalanceRevision extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['overrides' => 'array', 'published_at' => 'datetime', 'retired_at' => 'datetime'];
    }

    protected static function booted(): void
    {
        // Content is immutable once written; only the release state may change.
        static::updating(function (self $revision) {
            $changed = array_diff(array_keys($revision->getDirty()), ['status', 'published_at', 'published_by', 'retired_at', 'updated_at']);
            if ($changed) throw new \LogicException('Balance revisions are append-only: save a new draft instead.');
        });
        static::deleting(fn () => throw new \LogicException('Balance revisions are never deleted.'));
    }

    public function parent() { return $this->belongsTo(self::class, 'parent_id'); }

    /** The pinned form carried by match plans and replay headers. */
    public function pin(): array
    {
        return ['id' => $this->id, 'hash' => $this->hash, 'overrides' => (object) ($this->overrides ?? [])];
    }
}
