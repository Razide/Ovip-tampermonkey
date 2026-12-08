// ==UserScript==
// @name         Ovip Megjegyzés Ellenőrző
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  A hiányzó termékek megjegyzéseinek megjelenítése a rendelési oldalon
// @author       Jenova
// @match        https://www.ovip.hu/rendelesek/*
// @grant        GM_xmlhttpRequest
// @connect      www.ovip.hu
// ==/UserScript==

(function() {
	'use strict';

	// 1. Megkeressük a gomb helyét
	const targetParagraph = Array.from(document.querySelectorAll('p.lead'))
	.find(p => p.textContent.trim() === 'Vásárolt termékek');

	if (!targetParagraph) return;

	// 2. Gomb létrehozása
	const checkButton = document.createElement('button');
	checkButton.innerHTML = 'Megjegyzések ellenőrzése';
	checkButton.type = 'button';
	checkButton.className = 'btn btn-sm btn-warning';
	checkButton.style.margin = '10px 0';
	targetParagraph.parentNode.insertBefore(checkButton, targetParagraph.nextSibling);

	checkButton.addEventListener('click', function(e) {
		e.preventDefault();
		checkButton.disabled = true;
		checkButton.innerHTML = 'Ellenőrzés...';

		const rows = document.querySelectorAll('tr');

		rows.forEach((row) => {
			// Csak a piros színű (készlethiányos) mennyiségeket nézzük
			const dangerSpan = row.querySelector('span.text-danger');

			if (dangerSpan) {
				const productLink = row.querySelector('a[href*="termek_id="]');

				if (productLink) {
					const url = productLink.href;
					const targetCell = productLink.closest('td') || productLink.parentElement;
					fetchProductNote(url, targetCell);
				}
			}
		});

		setTimeout(() => {
			checkButton.disabled = false;
			checkButton.innerHTML = 'Megjegyzések ellenőrzése';
		}, 2000);
	});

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

				if (noteText && noteText !== "" && noteText !== "Számla tétel megjegyzése") {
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
