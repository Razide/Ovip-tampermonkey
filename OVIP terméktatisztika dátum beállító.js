// ==UserScript==
// @name         OVIP terméktatisztika dátum beállító
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Beállítja a statisztikai lekérdezés kezdő dátumát az OVIP raktárkezelő felületén.
// @author       Gemini
// @match        https://www.ovip.hu/raktarkezelo/?termek_id=*&oldal=statisztika*
// @grant        window.location.href
// ==/UserScript==

(function() {
	'use strict';

	// Ellenőrizzük, hogy az URL már tartalmazza-e a stat_datum_tol paramétert.
	if (!window.location.href.includes('&stat_datum_tol=')) {
		// Ha nem, akkor módosítjuk az URL-t.

		const currentDate = new Date();

		// Kiszámítjuk az egy évvel korábbi dátumot.
		const targetYear = currentDate.getFullYear() - 1;

		// A hónap sorszámot kérjük (0-11), ehhez 1-et hozzáadva kapjuk meg a naptári hónapot (1-12).
		// A padStart() metódussal biztosítjuk, hogy a hónap kétjegyű legyen (pl. 09).
		const targetMonth = (currentDate.getMonth() + 1).toString().padStart(2, '0');

		const newParam = `&stat_datum_tol=${targetYear}-${targetMonth}&stat_datum_ig=`;

		// Létrehozzuk az új URL-t.
		const newUrl = window.location.href + newParam;

		// Átirányítjuk a böngészőt az új URL-re.
		// Ez a lépés hatására az oldal újra betöltődik.
		window.location.href = newUrl;
	}
})();
