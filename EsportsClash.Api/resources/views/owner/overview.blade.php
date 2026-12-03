@extends('evolution.layout')
@section('title','Overview')
@section('content')
<div class="page-heading"><div><p class="eyebrow">THE CONTROL ROOM</p><h1>Your circuit, at a glance.</h1><p class="muted">Matches, world activity, and the things that need your attention.</p></div><a class="button" href="{{ route('owner.overview') }}">Refresh overview ↻</a></div>
<p class="oc-observed">Observed {{ \Illuminate\Support\Carbon::parse($pulse['observed_at'])->timezone('Asia/Manila')->format('j M Y · H:i:s') }} Manila · Counts refresh on request, cached for up to 15 seconds.</p>
<div class="oc-metrics">
@foreach([['MATCHES RUNNING',$pulse['counts']['running']??0,'Simulation and broadcast pipeline'],['AWAITING PROCESSING',$pulse['counts']['allocated']??0,'Allocated matches, including future fixtures'],['CLUBS IN THE WORLD',$pulse['clubs'],$pulse['human_clubs'].' human-managed clubs'],['QUEUED JOBS',$pulse['pending_jobs'],'Pending work across application queues']] as [$label,$value,$detail])
<article class="oc-metric"><span>{{ $label }}</span><strong>{{ number_format($value) }}</strong><small>{{ $detail }}</small></article>
@endforeach
</div>
<div class="oc-section-heading"><div><p class="eyebrow">KEEP THINGS MOVING</p><h2>Needs your attention</h2></div><span class="oc-muted">Observations, not automatic actions</span></div>
<div class="oc-attention-grid">
<article class="panel oc-attention"><span class="oc-status oc-status--{{ $pulse['blocked'] ? 'warning' : 'completed' }}">{{ $pulse['blocked'] ? 'Allocation review' : 'No disabled maps queued' }}</span><h3>{{ number_format($pulse['blocked']) }} matches on disabled maps</h3><p>The current worker cannot accept these live-map allocations. Original match records are retained.</p><a href="{{ route('owner.matches',['status'=>'allocated']) }}">Review allocated matches →</a></article>
<article class="panel oc-attention"><span class="oc-status oc-status--{{ $pulse['learning']['state'] }}">Learning · {{ $pulse['learning']['label'] }}</span><h3>{{ $pulse['learning']['model'] }}</h3><p>{{ $pulse['learning']['reason'] }}</p><a href="{{ route('owner.learning') }}">Inspect learning status →</a></article>
</div>
<section class="panel oc-panel"><div class="oc-section-heading"><div><p class="eyebrow">MATCH OPERATIONS</p><h2>Recently updated</h2></div><a href="{{ route('owner.matches') }}">All matches →</a></div>@include('owner.match-table',['rows'=>$pulse['recent']])</section>
<div class="oc-bottom-grid">
<section class="panel"><p class="eyebrow">BACKGROUND WORK</p><h2>Latest job failures</h2><p class="muted">The latest six records from the failure archive. Historical failures do not imply a current outage.</p><div class="oc-events">@forelse($pulse['failures'] as $failure)<article><span class="oc-event-dot" aria-hidden="true"></span><div><strong>{{ $failure['job'] }}</strong><p>{{ $failure['reason'] }}</p><small>{{ \Illuminate\Support\Carbon::parse($failure['at'])->timezone('Asia/Manila')->format('j M Y, H:i') }} Manila · #{{ $failure['id'] }}</small></div></article>@empty<div class="oc-empty">No failed jobs recorded.</div>@endforelse</div></section>
<section class="panel oc-world-card"><p class="eyebrow">THE WORLD KEEPS PLAYING</p><h2>Beyond the server.</h2><p>Clubs are building squads, trading players, and preparing for their next matchday.</p><div class="oc-world-stat"><strong>{{ number_format($pulse['auctions']) }}</strong><span>open transfer auctions</span></div><a class="button primary" href="{{ route('world.dashboard') }}">Open World Desk →</a><a href="{{ rtrim(config('game_bootstrap.game_url'),'/') }}#wire">Read The Wire ↗</a></section>
</div>
@endsection
