<?php
namespace App\Http\Controllers;

use App\Services\ReportDeletionService;
use Illuminate\Http\Request;

class ReportDeletionController extends Controller {
    public function destroy(Request $request, string $type, string $id, ReportDeletionService $service) {
        $service->delete($type, [$id]);
        return redirect()->route('evolution.reports')->with('status', 'Report details cleared from the dashboard. Worker artifacts and balance decisions are managed separately.');
    }
}
