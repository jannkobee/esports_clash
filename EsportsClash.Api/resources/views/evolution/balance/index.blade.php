@extends('evolution.layout')
@section('title', 'FPS balance')
@section('content')
<section class="panel">
    <div class="section-heading"><div><p class="eyebrow">LIVE FPS ENGINE</p><h1>Balance</h1></div></div>
    @if(session('status'))<p role="status">{{ session('status') }}</p>@endif
    @if($errors->any())<p role="alert">{{ $errors->first() }}</p>@endif
    <p>Every match is pinned to the revision published when it is allocated. Publishing or rolling back changes only matches allocated afterwards; allocated matches and their replays keep their rules.</p>
    <div class="metrics">
        <article class="metric"><span>New matches use</span><strong>{{ $published ? '#'.$published->id.' '.$published->label : 'Built-in rules' }}</strong><small>{{ $published ? 'Published '.$published->published_at?->timezone('Asia/Manila')->format('M j, g:i A').' · '.substr($published->hash,0,12) : 'No published revision' }}</small></article>
        <article class="metric"><span>Changed fields</span><strong>{{ count($publishedDiff) }}</strong><small>Against the engine's built-in values</small></article>
    </div>
    <div class="actions">
        <a class="button-tactile" href="{{ route('fps-balance.edit', $published ? ['base' => $published->id] : []) }}">New draft{{ $published ? ' from the published revision' : '' }}</a>
        @if($published)
        <form method="post" action="{{ route('fps-balance.unpublish') }}">@csrf<label><input type="checkbox" name="confirm" value="1" required> Confirm</label><button class="danger">Return future matches to built-in rules</button></form>
        @endif
    </div>
</section>
<section class="panel">
    <h2>Revisions</h2>
    <table>
        <thead><tr><th>#</th><th>Label</th><th>Status</th><th>Changes</th><th>Hash</th><th>Saved</th><th></th></tr></thead>
        <tbody>
        @forelse($revisions as $revision)
            <tr>
                <td>{{ $revision->id }}</td>
                <td><a href="{{ route('fps-balance.show', $revision) }}">{{ $revision->label }}</a></td>
                <td><span class="badge">{{ $revision->status }}</span></td>
                <td>{{ count($revision->overrides ?? []) }}</td>
                <td><code>{{ $revision->hash ? substr($revision->hash, 0, 12) : 'built-in' }}</code></td>
                <td>{{ $revision->created_at?->timezone('Asia/Manila')->format('M j, g:i A') }}</td>
                <td><a href="{{ route('fps-balance.test', $revision) }}" target="_blank" rel="noopener">Test in a private match</a></td>
            </tr>
        @empty
            <tr><td colspan="7">No revisions yet. New matches use the engine's built-in rules.</td></tr>
        @endforelse
        </tbody>
    </table>
    {{ $revisions->links('evolution.pagination') }}
</section>
<section class="panel">
    <h2>What can be edited</h2>
    <p>Fields come from the engine's registry: each is read by the simulation, the bots' estimates and the viewer from the same revision. Spray patterns, hit zones beyond head and body, halftime and overtime structure, and map geometry are engine code, not balance values.</p>
    <ul>@foreach($sections as $key => $title)<li><a href="{{ route('fps-balance.edit', array_filter(['base' => $published?->id, 'section' => $key])) }}">{{ $title }}</a></li>@endforeach</ul>
</section>
@endsection
