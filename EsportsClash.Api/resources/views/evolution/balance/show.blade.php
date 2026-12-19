@extends('evolution.layout')
@section('title', 'FPS balance revision #'.$revision->id)
@section('content')
<section class="panel">
    <div class="section-heading"><div><p class="eyebrow">REVISION #{{ $revision->id }} · {{ strtoupper($revision->status) }}</p><h1>{{ $revision->label }}</h1></div><a href="{{ route('fps-balance.index') }}">Back to balance</a></div>
    @if(session('status'))<p role="status">{{ session('status') }}</p>@endif
    @if($errors->any())<p role="alert">{{ $errors->first() }}</p>@endif
    <p>Hash <code>{{ $revision->hash ?: 'built-in' }}</code>@if($revision->parent) · from <a href="{{ route('fps-balance.show', $revision->parent) }}">#{{ $revision->parent->id }}</a>@endif</p>
    @if($revision->notes)<p>{{ $revision->notes }}</p>@endif
    <div class="actions">
        <a class="button-tactile" href="{{ route('fps-balance.test', $revision) }}" target="_blank" rel="noopener">Test in a private Fontessa match</a>
        <a href="{{ route('fps-balance.edit', ['base' => $revision->id]) }}">Edit as a new draft</a>
        @if($revision->status !== 'published')
        <form method="post" action="{{ route('fps-balance.publish', $revision) }}">@csrf
            <label><input type="checkbox" name="confirm" value="1" required> Use for every match allocated from now on</label>
            <button class="primary">{{ $revision->status === 'retired' ? 'Roll back to this revision' : 'Publish' }}</button>
        </form>
        @endif
    </div>
    <p class="fine">The private match opens in the game, plays on the same seed under this revision and under {{ $published && $published->id !== $revision->id ? 'the published revision' : 'the built-in rules' }}, and never teaches the bots or changes any club.</p>
</section>
@foreach([['Against the published revision', $againstPublished], ['Against its parent', $againstParent], ['Against the built-in rules', $againstBuiltIn]] as [$title, $rows])
    @continue($rows === null)
    <section class="panel">
        <h2>{{ $title }}</h2>
        @if(!$rows)<p>No differences.</p>@else
        <table><thead><tr><th>Field</th><th>From</th><th>To</th><th>Unit</th></tr></thead><tbody>
        @foreach($rows as $row)<tr><td>{{ $row['label'] }}<br><small><code>{{ $row['key'] }}</code></small></td><td>{{ $row['from'] }}</td><td><strong>{{ $row['to'] }}</strong></td><td>{{ $row['unit'] }}</td></tr>@endforeach
        </tbody></table>@endif
    </section>
@endforeach
@endsection
