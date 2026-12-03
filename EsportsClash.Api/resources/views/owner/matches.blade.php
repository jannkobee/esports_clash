@extends('evolution.layout')
@section('title','Matches')
@section('content')
<div class="page-heading"><div><p class="eyebrow">MATCH OPERATIONS</p><h1>Every match has a story.</h1><p class="muted">Inspect the pipeline, find blocked allocations, and follow recorded progress.</p></div></div>
<form method="get" class="panel oc-filters" data-no-ajax>
<label>Status<select name="status"><option value="">All statuses</option>@foreach($statuses as $status)<option value="{{ $status }}" @selected(request('status')===$status)>{{ ucfirst($status) }}</option>@endforeach</select></label>
<label>Map<select name="map"><option value="">All maps</option>@foreach(['fontessa','spillway'] as $map)<option value="{{ $map }}" @selected(request('map')===$map)>{{ ucfirst($map) }}</option>@endforeach</select></label>
<label class="oc-id-filter">Match ID<input name="id" value="{{ request('id') }}" placeholder="Exact match UUID" maxlength="36"></label><button class="primary">Apply filters</button><a href="{{ route('owner.matches') }}">Reset</a>
</form>
<section class="panel oc-panel">@include('owner.match-table',['rows'=>$matches])</section>
<nav class="oc-pagination" aria-label="Match pages">@if($matches->previousPageUrl())<a class="button" rel="prev" href="{{ $matches->previousPageUrl() }}">← Previous</a>@endif<span>Page {{ $matches->currentPage() }}</span>@if($matches->nextPageUrl())<a class="button" rel="next" href="{{ $matches->nextPageUrl() }}">Next →</a>@endif</nav>
<p class="oc-muted">Status and map filters stay selected as you move between pages. Inspection does not start, cancel, or rewrite matches.</p>
@endsection
