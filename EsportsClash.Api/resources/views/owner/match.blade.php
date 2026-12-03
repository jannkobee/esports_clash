@extends('evolution.layout')
@section('title','Inspect match')
@section('content')
<a class="oc-back" href="{{ route('owner.matches') }}">← All matches</a>
<div class="page-heading"><div><p class="eyebrow">MATCH INSPECTION</p><h1>{{ $match['blue'] }} <span class="oc-muted">vs</span> {{ $match['red'] }}</h1><p class="muted oc-break">{{ $match['id'] }}</p></div><span class="oc-status oc-status--{{ $match['reason'] ? 'warning' : $match['status'] }}">{{ ucfirst($match['status']) }}</span></div>
@if($match['reason'])<section class="panel oc-review"><p class="eyebrow">NEEDS ATTENTION</p><h2>Allocation review</h2><p>{{ $match['reason'] }}</p></section>@endif
<section class="panel"><h2>Recorded progress</h2><dl class="oc-record">
@foreach(['Competition'=>$match['competition'],'Map'=>ucfirst($match['map']),'Engine'=>$match['version'] ? 'Version '.$match['version'] : 'Historical engine','Kickoff'=>$match['kickoff'],'Started'=>$match['started_at'],'Completed'=>$match['completed_at'],'Last updated'=>$match['updated_at']] as $label=>$value)
<div><dt>{{ $label }}</dt><dd>{{ in_array($label,['Kickoff','Started','Completed','Last updated']) ? ($value ? \Illuminate\Support\Carbon::parse($value)->timezone('Asia/Manila')->format('j M Y, H:i:s').' Manila' : 'Not recorded') : $value }}</dd></div>@endforeach
</dl></section><p class="oc-muted">This is an observation of the stored allocation. Private player DNA, learner payloads, and unannounced results are not exposed here.</p>
@endsection
