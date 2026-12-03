<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\EvolutionDashboardController;
use App\Http\Middleware\EnsureEvolutionOwner;

Route::redirect('/', '/evolution/overview');
Route::middleware('guest')->group(function () {
    Route::get('/login', [EvolutionDashboardController::class, 'loginForm'])->name('login');
    Route::post('/login', [EvolutionDashboardController::class, 'login'])->middleware('throttle:5,1');
});
Route::post('/logout', [EvolutionDashboardController::class, 'logout'])->middleware('auth')->name('logout');
Route::middleware(['auth', EnsureEvolutionOwner::class])->prefix('evolution')->group(function () {
    Route::get('/overview', [\App\Http\Controllers\OwnerConsoleController::class, 'overview'])->name('owner.overview');
    Route::get('/matches', [\App\Http\Controllers\OwnerConsoleController::class, 'matches'])->name('owner.matches');
    Route::get('/matches/{match}', [\App\Http\Controllers\OwnerConsoleController::class, 'match'])->whereUuid('match')->name('owner.match');
    Route::get('/learning', [\App\Http\Controllers\OwnerConsoleController::class, 'learning'])->name('owner.learning');
    Route::get('/game-modes', [\App\Http\Controllers\GameModeController::class, 'index'])->name('game-modes.index');
    Route::post('/game-modes', [\App\Http\Controllers\GameModeController::class, 'update'])->name('game-modes.update');
    Route::get('/world', [\App\Http\Controllers\WorldSimulationController::class, 'dashboard'])->name('world.dashboard');
    Route::post('/world/arena-updates',[\App\Http\Controllers\ArenaUpdateController::class,'store'])->name('world.arena-updates')->middleware('throttle:6,1');
    Route::prefix('catalog/{kind}')->whereIn('kind',['item','skill'])->controller(\App\Http\Controllers\GameContentController::class)->group(function () {
        Route::get('/', 'index')->name('catalog.index');
        Route::get('/create', 'create')->name('catalog.create');
        Route::post('/', 'store')->name('catalog.store');
        Route::get('/{content}/edit', 'edit')->name('catalog.edit');
        Route::put('/{content}', 'update')->name('catalog.update');
        Route::delete('/{content}', 'destroy')->name('catalog.destroy');
        Route::post('/{content}/restore', 'restore')->name('catalog.restore');
        Route::post('/{content}/assign', 'assign')->name('catalog.assign');
    });
    Route::post('/intelligence', [\App\Http\Controllers\IntelligenceController::class,'start'])->name('intelligence.start');
    Route::post('/intelligence/settings', [\App\Http\Controllers\IntelligenceController::class,'configure'])->name('intelligence.settings');
    Route::post('/intelligence/{id}/resume', [\App\Http\Controllers\IntelligenceController::class,'resume'])->name('intelligence.resume');
    Route::post('/intelligence/{id}/activate', [\App\Http\Controllers\IntelligenceController::class,'activate'])->name('intelligence.activate');
    Route::post('/intelligence/rollback', [\App\Http\Controllers\IntelligenceController::class,'rollback'])->name('intelligence.rollback');
    Route::prefix('management/{kind}')->whereIn('kind',['avatar','item'])->controller(\App\Http\Controllers\ContentManagementController::class)->group(function () {
        Route::get('/', 'index')->name('management.index');
        Route::get('/create', 'create')->name('management.create');
        Route::post('/import', 'import')->middleware('throttle:6,1')->name('management.import');
        Route::post('/', 'store')->name('management.store');
        Route::get('/{content}/edit', 'edit')->whereUuid('content')->name('management.edit');
        Route::put('/{content}', 'update')->whereUuid('content')->name('management.update');
        Route::post('/{content}/action', 'action')->whereUuid('content')->name('management.action');
        Route::get('/{content}/download', 'download')->whereUuid('content')->name('management.download');
    });

    Route::delete('/reports/{type}/{id}',[\App\Http\Controllers\ReportDeletionController::class,'destroy'])->whereIn('type',['ml'])->whereUuid('id')->name('reports.delete');
    Route::get('/', [EvolutionDashboardController::class, 'index'])->name('dashboard');
    Route::get('/ml/reports', [EvolutionDashboardController::class, 'archive'])->name('evolution.reports');
    Route::get('/live', [EvolutionDashboardController::class, 'live'])->name('evolution.live');
    Route::get('/runs/{run}', [EvolutionDashboardController::class, 'report'])->name('evolution.report');
    Route::get('/runs/{run}/download', [EvolutionDashboardController::class, 'download'])->name('evolution.download');
    Route::post('/settings', [EvolutionDashboardController::class, 'settings'])->name('evolution.settings');
    Route::post('/operations', [EvolutionDashboardController::class, 'operations'])->middleware('throttle:12,1')->name('evolution.operations');
    Route::post('/runs', [EvolutionDashboardController::class, 'start'])->middleware('throttle:5,1')->name('evolution.start');
    Route::post('/runs/{id}/stop', [EvolutionDashboardController::class, 'stop'])->name('evolution.stop');
    Route::post('/reviews/{id}/decision', [EvolutionDashboardController::class, 'decide'])->name('evolution.decide');
});
