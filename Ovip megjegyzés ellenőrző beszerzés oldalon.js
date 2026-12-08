// ==UserScript==
// @name         OVIP Beszerzés - Megjegyzések ellenőrzése
// @namespace    http://tampermonkey.net/
// @version      1.1
// @description  Megjegyzések automatikus betöltése a beszerzési táblázat termékei alá
// @author       Gasztronagyker
// @match        https://www.ovip.hu/beszerzes/*
// @grant        GM_xmlhttpRequest
// @connect      www.ovip.hu
// ==/UserScript==

(function() {
	'use strict';

	// Ellenőrizzük, hogy az URL-ben szerepel-e az "id=" kifejezés is
	if (!window.location.href.includes('id=')) {
		return;
	}

	// 1. Megkeressük a gomb helyét: a <div id="termekek_tabla_div"> elemet
	const targetDiv = document.getElementById('termekek_tabla_div');
	if (!targetDiv) return;

	// 2. Gomb létrehozása
	const checkButton = document.createElement('button');
	checkButton.innerHTML = 'Megjegyzés ellenőrzés';
	checkButton.type = 'button';
	checkButton.className = 'btn btn-sm btn-warning';
	checkButton.style.margin = '10px 0';

	// Beszúrjuk a div elé
	targetDiv.parentNode.insertBefore(checkButton, targetDiv);

	// 3. Gomb eseménykezelője
	checkButton.addEventListener('click', function(e) {
		e.preventDefault();
		checkButton.disabled = true;
		checkButton.innerHTML = 'Ellenőrzés folyamatban...';

		// Megkeressük a terméktáblázat összes sorát
		const rows = targetDiv.querySelectorAll('tr');

		rows.forEach((row) => {
			// Megkeressük a termék linkjét a soron belül (pl. tetel_link_nev class vagy termek_id= paraméter)
			const productLink = row.querySelector('a.tetel_link_nev') || row.querySelector('a[href*="termek_id="]');

			if (productLink) {
				const url = productLink.href;
				// A cél cella, ahová a megjegyzés kerülni fog (a terméknevét tartalmazó cella)
				const targetCell = productLink.closest('td') || productLink.parentElement;

				if (url && targetCell) {
					fetchProductNote(url, targetCell);
				}
			}
		});

		// Visszaállítjuk a gomb állapotát kis késleltetéssel, amíg a kérések elindulnak
		setTimeout(() => {
			checkButton.disabled = false;
			checkButton.innerHTML = 'Megjegyzés ellenőrzés';
		}, 2000);
	});

	// 4. Háttérkérés a termékoldalhoz és megjegyzés kinyerése
	function fetchProductNote(url, targetCell) {
		GM_xmlhttpRequest({
			method: "GET",
			url: url,
			onload: function(response) {
				const parser = new DOMParser();
				const doc = parser.parseFromString(response.responseText, "text/html");

				// Az adat a termékoldal #megjegyzes ID-jú textarea mezőjében van
				const textArea = doc.getElementById('megjegyzes');
				let noteText = textArea ? (textArea.value || textArea.textContent).trim() : "";

				// Ha van érvényes megjegyzés (és nem az alapértelmezett placeholder szöveg)
				if (noteText && noteText !== "" && noteText !== "Számla tétel megjegyzése") {
					// Ellenőrizzük, hogy még nem adtuk-e hozzá korábban ehhez a cellához
					if (!targetCell.querySelector('.custom-note-added')) {
						const noteDisplay = document.createElement('div');
						noteDisplay.className = 'custom-note-added';
						noteDisplay.style.cssText = `
						color: #d9534f !important;
						font-weight: bold;
						font-size: 13px;
						margin-top: 5px;
						display: block;
						border-left: 4px solid #d9534f;
						padding: 2px 8px;
						background: #fff5f5;
						border-radius: 0 4px 4px 0;
						`;
						// Csak az ikon és a szöveg, a "Megjegyzés:" felirat nélkül
						noteDisplay.innerHTML = '📝 ' + noteText;
						targetCell.appendChild(noteDisplay);
					}
				}
			}
		});
	}

})();
