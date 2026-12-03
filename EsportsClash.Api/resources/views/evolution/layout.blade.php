<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>@yield('title', 'Overview') · Hexafrags Control</title>
    <link rel="stylesheet" href="{{ asset('evolution.css') }}?v={{ filemtime(public_path('evolution.css')) }}">
    <script src="{{ asset('evolution.js') }}?v={{ filemtime(public_path('evolution.js')) }}" defer></script>
    @if(app()->environment('local') && config('app.dev_vite_url'))
    <script type="module" src="{{ rtrim(config('app.dev_vite_url'), '/') }}/@@vite/client"></script>
    @endif
</head>
<body class="owner-console {{ auth()->check() ? 'is-owner' : 'is-guest' }}">
<a class="oc-skip" href="#main-content">Skip to content</a>
<header class="topbar">
    <a class="brand" href="{{ route('owner.overview') }}" wire:navigate aria-label="Hexafrags Control overview"><span class="oc-mark" aria-hidden="true">H</span><span><strong>hexafrags</strong><small>CONTROL</small></span></a>
    @auth
    <nav class="report-nav" aria-label="Control sections">
        <p class="oc-nav-label">YOUR WORLD, IN VIEW</p>
        <a href="{{ route('owner.overview') }}" @if(request()->routeIs('owner.overview')) aria-current="page" @endif><span aria-hidden="true">◈</span> Overview</a>
        <a href="{{ route('owner.matches') }}" @if(request()->routeIs('owner.matches','owner.match')) aria-current="page" @endif><span aria-hidden="true">▤</span> Matches</a>
        <a href="{{ route('world.dashboard') }}" @if(request()->routeIs('world.dashboard')) aria-current="page" @endif><span aria-hidden="true">◎</span> World</a>
        <a href="{{ route('owner.learning') }}" @if(request()->routeIs('owner.learning')) aria-current="page" @endif><span aria-hidden="true">↗</span> Learning</a>
        <details class="oc-advanced" @if(request()->routeIs('dashboard','evolution.*','intelligence.*','game-modes.*','catalog.*','management.*')) open @endif>
            <summary>Advanced</summary>
            <a href="{{ route('dashboard') }}" @if(request()->routeIs('dashboard')) aria-current="page" @endif>Offline study controls</a>
            <a href="{{ route('evolution.reports') }}" @if(request()->routeIs('evolution.reports','evolution.report')) aria-current="page" @endif>Study reports</a>
            <a href="{{ route('game-modes.index') }}" @if(request()->routeIs('game-modes.*')) aria-current="page" @endif>Game-mode compatibility</a>
            <a href="{{ route('catalog.index','item') }}" @if(request()->routeIs('catalog.*') && request()->route('kind')==='item') aria-current="page" @endif>Legacy items</a>
            <a href="{{ route('catalog.index','skill') }}" @if(request()->routeIs('catalog.*') && request()->route('kind')==='skill') aria-current="page" @endif>Legacy skills</a>
            <a href="{{ route('management.index','avatar') }}" @if(request()->routeIs('management.*')) aria-current="page" @endif>Legacy design drafts</a>
        </details>
    </nav>
    <div class="oc-account account-block"><span class="oc-avatar" aria-hidden="true">{{ strtoupper(substr(auth()->user()->name,0,1)) }}</span><div><strong>{{ auth()->user()->name }}</strong><small>Owner access</small></div><form method="post" action="{{ route('logout') }}" data-no-ajax>@csrf<button class="quiet" aria-label="Sign out">↪</button></form></div>
    @endauth
</header>
<main id="main-content" tabindex="-1">
    <div class="oc-topline"><span>HEXAFRAGS / OWNER WORKSPACE</span><a href="{{ rtrim(config('game_bootstrap.game_url'), '/') }}">Open game ↗</a></div>
    @if(session('status'))<div class="notice success" role="status">{{ session('status') }}</div>@endif
    @if($errors->any())<div class="notice error" role="alert"><strong>Check the following</strong><ul>@foreach($errors->all() as $error)<li>{{ $error }}</li>@endforeach</ul></div>@endif
    @yield('content')
    <footer class="ops-footer">HEXAFRAGS CONTROL <span>Owner access · Times shown in Manila</span></footer>
</main>
<div id="toast-container" aria-live="polite"></div>
</body>
</html>
