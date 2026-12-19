<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Owner balance revisions for the live FPS engine. Rows are never edited or deleted: saving a draft adds a row,
 * and only `status`, `published_at` and `retired_at` change afterwards. A match plan copies the published
 * revision's overrides and hash, so later releases never reach an allocated match or its replay.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('fps_balance_revisions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('parent_id')->nullable()->constrained('fps_balance_revisions')->nullOnDelete();
            $table->string('label', 120);
            $table->text('notes')->nullable();
            $table->json('overrides');
            // SHA-256 of the canonical overrides; '' is the built-in rules.
            $table->string('hash', 64);
            $table->string('status', 16)->default('draft');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('published_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampTz('published_at')->nullable();
            $table->timestampTz('retired_at')->nullable();
            $table->timestampsTz();
            $table->index(['status', 'published_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fps_balance_revisions');
    }
};
