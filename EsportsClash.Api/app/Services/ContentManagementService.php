<?php
namespace App\Services;
use App\Models\ManagedContent;
use Illuminate\Support\Facades\DB;
class ContentManagementService {
    public const AVATAR_STATS = ['hp'=>[1,20000,'Health'], 'ad'=>[0,2000,'Attack damage'], 'armor'=>[0,1000,'Armor'], 'mr'=>[0,1000,'Magic resistance'], 'aspd'=>[0.1,5,'Attacks / second'], 'range'=>[0.1,30,'Attack range (game units)']];
    public const SLOTS = ['skill1'=>'Skill 1','skill2'=>'Skill 2','ultimate'=>'Ultimate'];

    public function sources(string $kind): array {
        if($kind==='avatar') {
            $snapshot=app(GameContentService::class)->snapshot();
            $skills=collect($snapshot['records'])->where('kind','skill')->keyBy('id');
            return \App\Models\GameContent::where('kind','avatar')->orderBy('id')->get()->map(function($entry)use($skills){
                $p=$entry->payload;$p['id']=$entry->id;$p['name']=$p['internalName'];
                $p['passiveDesc']=$skills->get($entry->id.':passive')['data']['desc']??'';
                foreach(self::SLOTS as $slot=>$label)$p[$slot]=$skills->get($entry->id.':'.$slot)['data']??[];
                return $p;
            })->all();
        }
        return json_decode(file_get_contents(resource_path($kind==='avatar'?'game/catalog.json':'game/management-items.json')), true, 512, JSON_THROW_ON_ERROR)[$kind==='avatar'?'avatars':'items'];
    }
    public function import(string $kind, int $actor): int {
        return DB::transaction(function () use ($kind,$actor) {
            $count=0;
            foreach ($this->sources($kind) as $source) {
                // Unique source identity prevents refresh from overwriting edited drafts.
                $entry=ManagedContent::firstOrCreate(['kind'=>$kind,'source_id'=>$source['id']], ['name'=>$source['displayName']??$source['name'],'payload'=>$source,'updated_by'=>$actor]);
                if ($entry->wasRecentlyCreated) { $this->snapshot($entry,'import',$actor); $count++; }
            }
            return $count;
        });
    }
    private function snapshot(ManagedContent $entry, string $action, int $actor): void {
        $entry->revisions()->create(['version'=>$entry->version,'action'=>$action,'status'=>$entry->status,'payload'=>$entry->payload,'created_by'=>$actor,'created_at'=>now()]);
    }
    public function prompt(ManagedContent $entry): string {
        $p=$entry->payload; $b=$p['designBrief']??[];
        $lines=[strtoupper($entry->kind).' DESIGN BRIEF: '.$entry->name, 'Draft v'.$entry->version.' / Not published', '', 'Appearance: '.($b['appearancePrompt']??'Not specified')];
        if ($entry->kind==='avatar') {
            $lines[]='Identity: '.($p['title']??'').' / '.($p['archetype']??'').' / '.$p['primaryRole'];
            $lines[]='Palette: '.$p['primaryColor'].' / '.$p['accentColor'];
            $lines[]='Passive: '.$p['passiveDesc'];
            $lines[]='Passive design: '.($b['passivePrompt']??'');
            foreach(self::SLOTS as $slot=>$label) {
                $s=$p[$slot];$sb=$b['skills'][$slot]??[];
                $lines[]="\n$label: ".$s['name']."\n".$s['desc'];
                $lines[]='Gameplay: '.($sb['gameplayPrompt']??'');
                $lines[]='Look / VFX: '.($sb['appearancePrompt']??'');
                $lines[]='Animation: '.($sb['animationPrompt']??'');
                $lines[]='Proposed values: '.$s['damage'].' '.$s['damageType'].' damage; '.$s['cooldown'].'s cooldown; '.($s['castType'] ?? 'cast type unspecified');
            }
            $lines[]="\nPreserve recognizable identity, weapon type, team readability and gameplay hitboxes. Synchronize visual wind-up, strike and recovery with actual combat timing; never change hit timing to fit animation.";
        } else {
            $lines[]='Tier / cost: '.$p['tier'].' / '.$p['cost'].' gold';
            $lines[]='Passive: '.$p['passiveName'].' - '.$p['passiveDesc'];
            $lines[]='Effect design: '.($b['effectPrompt']??'');
            $lines[]='Proposed stats: '.json_encode($p['stats']);
        }
        $lines[]="\nPrompts are design input. New mechanics require implementation and balance review. Asset generation and rigging are separate manual workflows; qualification precedes live use.";
        return implode("\n",$lines);
    }
}
