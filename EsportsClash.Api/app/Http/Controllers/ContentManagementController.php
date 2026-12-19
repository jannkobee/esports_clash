<?php
namespace App\Http\Controllers;
use App\Models\ManagedContent;
use App\Services\ContentManagementService as Content;
use Illuminate\Http\Request;
class ContentManagementController extends Controller {
    public function download(Request $request, string $kind, ManagedContent $content, Content $service) {
        abort_unless($content->kind===$kind,404);
        if($request->query('format')==='prompt') return response($service->prompt($content),200,['Content-Type'=>'text/plain; charset=UTF-8','Content-Disposition'=>'attachment; filename="'.$kind.'-'.$content->id.'-brief.txt"']);
        return response()->streamDownload(function() use($content) {echo json_encode(['schema'=>'esports-clash-content-draft-v1','kind'=>$content->kind,'status'=>$content->status,'version'=>$content->version,'live'=>false,'payload'=>$content->payload],JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);},$kind.'-'.$content->id.'-v'.$content->version.'.json',['Content-Type'=>'application/json']);
    }
}
