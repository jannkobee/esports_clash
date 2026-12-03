<?php
namespace App\Http\Controllers;

use App\Services\OwnerConsoleService;
use Illuminate\Http\Request;

class OwnerConsoleController extends Controller
{
    public function overview(OwnerConsoleService $console)
    {
        return view('owner.overview', ['pulse' => $console->overview()]);
    }

    public function matches(Request $request, OwnerConsoleService $console)
    {
        $filters = $request->validate(['status' => ['nullable', 'in:'.implode(',', OwnerConsoleService::STATUSES)],
            'map' => ['nullable', 'in:fontessa,spillway'], 'id' => ['nullable', 'uuid']]);
        $query = $console->matchQuery();
        foreach (['status' => 'status', 'map' => 'plan->fps->map_id', 'id' => 'id'] as $key => $column) {
            if (!empty($filters[$key])) $query->where($column, $filters[$key]);
        }
        $matches = $query->orderByDesc('updated_at')->orderByDesc('id')->simplePaginate(20)->withQueryString();
        $matches->through(fn ($match) => $console->matchSummary($match));
        return view('owner.matches', ['matches' => $matches, 'statuses' => OwnerConsoleService::STATUSES]);
    }

    public function match(string $match, OwnerConsoleService $console)
    {
        return view('owner.match', ['match' => $console->matchSummary($console->matchQuery()->whereKey($match)->firstOrFail())]);
    }

    public function learning(OwnerConsoleService $console)
    {
        return view('owner.learning', ['learning' => $console->learning()]);
    }
}
