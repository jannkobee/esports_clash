@extends('evolution.layout')
@section('title', 'Edit FPS balance')
@section('content')
<section class="panel">
    <div class="section-heading"><div><p class="eyebrow">NEW DRAFT</p><h1>{{ $sectionTitle }}</h1></div><a href="{{ route('fps-balance.index') }}">Back to balance</a></div>
    @if($errors->any())<div role="alert">@foreach($errors->all() as $error)<p>{{ $error }}</p>@endforeach</div>@endif
    <p>Starting from {{ $base ? 'revision #'.$base->id.' ('.$base->label.')' : 'the built-in rules' }}. Leave a field empty to use the built-in value. Saving creates a new draft; nothing changes for matches until you publish.</p>
    <form method="get" action="{{ route('fps-balance.edit') }}" class="actions">
        @if($base)<input type="hidden" name="base" value="{{ $base->id }}">@endif
        <label>Section <select name="section" onchange="this.form.submit()">@foreach($sectionTitles as $key => $title)<option value="{{ $key }}" @selected($key === $section)>{{ $title }}</option>@endforeach</select></label>
        <noscript><button>Open</button></noscript>
    </form>
    <form method="post" action="{{ route('fps-balance.store') }}">
        @csrf
        <input type="hidden" name="section" value="{{ $section }}">
        @if($base)<input type="hidden" name="base" value="{{ $base->id }}">@endif
        <table>
            <thead><tr><th>Field</th><th>Built-in</th><th>Value</th><th>Unit</th><th>Read by</th></tr></thead>
            <tbody>
            @foreach($fields as $key => $field)
                @php($name = 'values['.str_replace('.', '__', $key).']')
                @php($current = old('values.'.str_replace('.', '__', $key), $values[$key] ?? null))
                <tr>
                    <td><label for="f-{{ md5($key) }}">{{ $field['label'] }}</label><br><small><code>{{ $key }}</code></small></td>
                    <td>{{ is_bool($field['default']) ? '' : $field['default'] }}</td>
                    <td>
                        @if(isset($field['options']))
                            <select id="f-{{ md5($key) }}" name="{{ $name }}"><option value="">Built-in ({{ $field['default'] }})</option>@foreach($field['options'] as $option)<option value="{{ $option }}" @selected($current === $option)>{{ $option }}</option>@endforeach</select>
                        @else
                            <input id="f-{{ md5($key) }}" name="{{ $name }}" type="number" step="{{ !empty($field['integer']) ? 1 : 0.0001 }}" min="{{ $field['min'] ?? '' }}" max="{{ $field['max'] ?? '' }}" value="{{ $current }}" placeholder="{{ $field['default'] }}">
                        @endif
                    </td>
                    <td>{{ $field['unit'] }}@isset($field['min']) <small>({{ $field['min'] }}–{{ $field['max'] }})</small>@endisset</td>
                    <td><small>{{ $field['consumers'] }}</small></td>
                </tr>
            @endforeach
            </tbody>
        </table>
        <label>Draft name <input name="label" required maxlength="120" value="{{ old('label', ($base ? $base->label.' · ' : '').$sectionTitle) }}"></label>
        <label>Notes <textarea name="notes" maxlength="2000">{{ old('notes') }}</textarea></label>
        <button class="button-tactile">Save draft</button>
    </form>
</section>
@endsection
