// ==UserScript==
// @name         Firefox List Scroll Fix OVIP raktárkezelőben
// @namespace    http://tampermonkey.net/
// @version      1.0
// @match        https://www.ovip.hu/raktarkezelo/*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function() {
	'use strict';

	// Disabilítjuk a Firefox automatikus görgetési kísérletét
	if ('scrollRestoration' in history) {
		history.scrollRestoration = 'manual';
	}

	const SCROLL_POS_KEY = 'ovip_scroll_pos';

	// 1. KATTINTÁS MENTÉSE: ha bármelyik cellára rákattintunk a sorban
	document.addEventListener('click', function(e) {
		const rowCell = e.target.closest('td.belepo_sor, td[onclick*="termek_id"]');
		if (rowCell) {
			sessionStorage.setItem(SCROLL_POS_KEY, window.scrollY || window.pageYOffset);
			sessionStorage.setItem('ovip_navigated', 'true');
		}
	}, true);

	// 2. HELYREÁLLÍTÁS A LISTA OLDALON
	function scrollToTarget() {
		const hash = window.location.hash.replace('#', '');
		const savedPos = sessionStorage.getItem(SCROLL_POS_KEY);
		const navigated = sessionStorage.getItem('ovip_navigated');

		if (!hash && navigated !== 'true') return;

		let attempts = 0;
		const maxAttempts = 10; // ~fél másodpercig próbálkozik

		const interval = setInterval(function() {
			attempts++;

			let targetElem = null;

			// A: Keressük az <a name="2436321"> elemet
			if (hash) {
				targetElem = document.querySelector(`a[name="${hash}"]`);
			}

			if (targetElem) {
				// Megvan a horgony elem -> ráigazítjuk a képernyőt
				targetElem.scrollIntoView({ block: 'start', behavior: 'instant' });
			} else if (savedPos !== null) {
				// B: Ha nincs horgony, a mentett pixeltávolságra görgetünk
				window.scrollTo(0, parseInt(savedPos, 10));
			}

			// Ha letelt az időzítés, tisztítunk és leállunk
			if (attempts >= maxAttempts) {
				clearInterval(interval);
				sessionStorage.removeItem('ovip_navigated');
				sessionStorage.removeItem(SCROLL_POS_KEY);
			}
		}, 50);
	}

	// A Firefox bfcache és a dinamikus képek miatti többszörös indítás
	window.addEventListener('DOMContentLoaded', scrollToTarget);
	window.addEventListener('load', scrollToTarget);
	window.addEventListener('pageshow', scrollToTarget);
})();
