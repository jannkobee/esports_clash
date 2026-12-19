<?php
namespace App\Http\Controllers;

use App\Services\GameContentService;
use Illuminate\Support\Facades\Storage;

class GameContentController extends Controller {
    public function manifest(GameContentService $service) {
        return response()->json($service->snapshot())->header('Cache-Control','no-store');
    }
    public function imageFile(string $file) {
        abort_unless(preg_match('/^[a-f0-9]{64}\.(png|jpg|webp)$/D',$file),404);
        $disk=Storage::disk('local');abort_unless($disk->exists('catalog-images/'.$file),404);
        return response()->file($disk->path('catalog-images/'.$file),[
            'Cache-Control'=>'public, max-age=31536000, immutable','X-Content-Type-Options'=>'nosniff',
        ]);
    }
}
