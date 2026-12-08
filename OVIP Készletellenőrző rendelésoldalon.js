// ==UserScript==
// @name         OVIP Készletellenőrző rendelésoldalon
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Pirossal jelzi, ha a foglalt mennyiség nagyobb a vásárolt mennyiségnél
// @author       Gemini
// @match        https://www.ovip.hu/rendelesek/*
// @grant        none
// ==/UserScript==

(function() {
	'use strict';

	// 500 ms várakozás az oldal betöltése után
	setTimeout(function() {
		// Ellenőrizzük, hogy a specifikus címsor létezik-e az oldalon
		const targetHeader = $('p.lead[style*="display: inline"]').filter(function() {
			return $(this).text().trim() === "Vásárolt termékek";
		});

		if (targetHeader.length > 0) {
			// Megkeressük a táblázat összes sorát (tr)
			$('table.table-striped tr').each(function() {
				const $row = $(this);

				// 1. Első szám keresése: <td class="text-right"><b>X db</b>...
				// Olyan td-t keresünk, amiben van <b> és a szövege tartalmazza a "db"-t
				const firstTd = $row.find('td.text-right b').first();
				const firstValueRaw = firstTd.text().replace(/[^\d]/g, ''); // Csak a szám maradjon

				// 2. Második szám keresése: <span class="text-success">Y db</span>
				const secondSpan = $row.find('span.text-success').first();
				const secondValueRaw = secondSpan.text().replace(/[^\d]/g, '');

				// Ha mindkét számot sikerült kinyerni
				if (firstValueRaw !== "" && secondValueRaw !== "") {
					const firstNum = parseInt(firstValueRaw);
					const secondNum = parseInt(secondValueRaw);

					// Logika: Ha a második szám nagyobb, mint az első
					if (secondNum > firstNum) {
						secondSpan.removeClass('text-success').addClass('text-danger');
					}
				}
			});
		}
	}, 500);
})();
