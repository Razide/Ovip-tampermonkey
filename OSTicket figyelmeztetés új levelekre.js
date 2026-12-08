// ==UserScript==
// @name         OSticket új ticket értesítő
// @namespace    http://tampermonkey.net/
// @version      1.2
// @description  Címsor és OS értesítés ki-be kapcsolható jobb felső ikonnal
// @match        https://etelmintatasak.hu/ugyfelszolgalat/scp/tickets.php*
// @grant        none
// ==/UserScript==

(function() {
	'use strict';

	const originalTitle = document.title;
	let blinkInterval = null;
	let backgroundRefreshTimer = null;

	// Háttérben futó csendes lekérés időköze (60000 ms = 1 perc)
	const REFRESH_INTERVAL = 60000;

	let isAlertEnabled = localStorage.getItem('osTicketAlertEnabled') !== 'false';

	// --- UI Kapcsoló gomb ---
	const toggleBtn = document.createElement('div');
	toggleBtn.id = 'osticket-alert-toggle';
	updateToggleUI();

	const style = document.createElement('style');
	style.innerHTML = `
	#osticket-alert-toggle { position: fixed; top: 15px; right: 15px; z-index: 99999; padding: 10px 14px; border-radius: 50px; font-family: Arial, sans-serif; font-size: 14px; font-weight: bold; cursor: pointer; box-shadow: 0 4px 6px rgba(0,0,0,0.15); transition: all 0.2s ease; user-select: none; }
	#osticket-alert-toggle:hover { transform: scale(1.05); }
	`;
	document.head.appendChild(style);
	document.body.appendChild(toggleBtn);

	toggleBtn.addEventListener('click', () => {
		isAlertEnabled = !isAlertEnabled;
		localStorage.setItem('osTicketAlertEnabled', isAlertEnabled);
		updateToggleUI();
		if (!isAlertEnabled) { stopAlerts(); stopBackgroundTimer(); } else { startBackgroundTimer(); }
	});

	function updateToggleUI() {
		if (isAlertEnabled) {
			toggleBtn.innerHTML = '🔔 Értesítés: BE';
			toggleBtn.style.backgroundColor = '#2ecc71';
			toggleBtn.style.color = '#ffffff';
		} else {
			toggleBtn.innerHTML = '🔕 Értesítés: KI';
			toggleBtn.style.backgroundColor = '#e74c3c';
			toggleBtn.style.color = '#ffffff';
		}
	}

	// --- Segédfunkció: osTicket dátum string parszolása (ÉÉÉÉ.HH.NN. ÓÓ:PP) ---
	function parseTicketDate(dateStr) {
		try {
			// Példa bemenet: "2026.06.26. 18:52" -> megtisztítjuk a felesleges szóközöktől
			const cleanStr = dateStr.replace(/\s+/g, ' ').trim();
			const parts = cleanStr.split(' ');
			if (parts.length < 2) return null;

			// Dátum rész bontása (pontok mentén)
			const dateParts = parts[0].split('.');
			const year = parseInt(dateParts[0], 10);
			const month = parseInt(dateParts[1], 10) - 1; // JS hónapok 0-11 között vannak
			const day = parseInt(dateParts[2], 10);

			// Idő rész bontása (kettőspont mentén)
			const timeParts = parts[1].split(':');
			const hours = parseInt(timeParts[0], 10);
			const minutes = parseInt(timeParts[1], 10);

			return new Date(year, month, day, hours, minutes);
		} catch (e) {
			console.error("Dátum parszolási hiba:", dateStr, e);
			return null;
		}
	}

	// --- Segédfunkció: Ellenőrzi, hogy a ticket 1 órán belüli-e ---
	function isWithinOneHour(dateStr) {
		const ticketDate = parseTicketDate(dateStr);
		if (!ticketDate) return false; // Ha nem tudjuk értelmezni, biztonsági okokból elvetjük

		const now = new Date();
		const diffInMs = now - ticketDate;
		const diffInMinutes = diffInMs / (1000 * 60);

		// Csak akkor igaz, ha pozitív (nem jövőbeli) és legfeljebb 60 perces
		return diffInMinutes >= 0 && diffInMinutes <= 60;
	}

	// --- Ticket adatok és TÁRGY kinyerése a DOM-ból ---
	function scanTicketsFromDOM(rootNode) {
		const snapshot = {};
		const rows = rootNode.querySelectorAll('table.list.queue.tickets tbody tr');

		rows.forEach(row => {
			const checkbox = row.querySelector('input.ckb[name="tids[]"]');
			if (checkbox) {
				const ticketId = checkbox.value;
				const dateCell = row.cells[2];
				const lastUpdated = dateCell ? dateCell.textContent.trim() : '';

				const subjectCell = row.cells[3];
				let subject = '';
				if (subjectCell) {
					const subjectLink = subjectCell.querySelector('a');
					subject = subjectLink ? subjectLink.textContent.trim() : subjectCell.textContent.trim();
				}

				if (ticketId) {
					snapshot[ticketId] = {
						updated: lastUpdated,
			   subject: subject
					};
				}
			}
		});
		return snapshot;
	}

	// --- Változások részletes ellenőrzése időszűrővel ---
	function processTicketChanges(currentTickets) {
		if (!isAlertEnabled) return;

		const savedTicketsRaw = localStorage.getItem('osTicketLastKnownState');
		let oldTickets = savedTicketsRaw ? JSON.parse(savedTicketsRaw) : null;

		if (!oldTickets) {
			localStorage.setItem('osTicketLastKnownState', JSON.stringify(currentTickets));
			return;
		}

		let newTicketsList = [];
		let updatedTicketsList = [];

		for (let ticketId in currentTickets) {
			const current = currentTickets[ticketId];
			const old = oldTickets[ticketId];

			if (!old) {
				// Új elem került a listába -> CSAK AKKOR RIASZT, HA 1 ÓRÁN BELÜLI!
				if (isWithinOneHour(current.updated)) {
					newTicketsList.push(current.subject);
				} else {
					console.log(`osTicket: Új elem észlelve (${current.subject}), de elvetve, mert régi frissítésű: ${current.updated}`);
				}
			} else if (old.updated !== current.updated) {
				// Meglévő ticket módosult -> Mivel ez valós frissülés, itt is ellenőrizzük a biztonság kedvéért
				if (isWithinOneHour(current.updated)) {
					updatedTicketsList.push(current.subject);
				}
			}
		}

		localStorage.setItem('osTicketLastKnownState', JSON.stringify(currentTickets));

		// Riasztás összeállítása, ha maradt érvényes ticket a szűrés után
		if (newTicketsList.length > 0 || updatedTicketsList.length > 0) {
			let title = "osTicket Értesítés";
			let bodyLines = [];

			if (newTicketsList.length > 0) {
				bodyLines.push(`📩 Új (${newTicketsList.length} db):`);
				newTicketsList.forEach(subj => bodyLines.push(`• ${subj}`));
			}
			if (updatedTicketsList.length > 0) {
				if (bodyLines.length > 0) bodyLines.push("");
				bodyLines.push(`💬 Frissült (${updatedTicketsList.length} db):`);
				updatedTicketsList.forEach(subj => bodyLines.push(`• ${subj}`));
			}

			triggerAlert(title, bodyLines.join("\n"));
			document.body.addEventListener('click', stopAlerts, { once: true });
		}
	}

	// --- Csendes háttér-lekérés fetch segítségével ---
	function fetchTicketsSilently() {
		if (!isAlertEnabled) return;

		fetch(window.location.href)
		.then(response => response.text())
		.then(html => {
			const parser = new DOMParser();
			const doc = parser.parseFromString(html, 'text/html');
			const freshTickets = scanTicketsFromDOM(doc);
			processTicketChanges(freshTickets);
		})
		.catch(err => console.error("osTicket csendes frissítési hiba:", err));
	}

	// --- Riasztások kezelése ---
	function triggerAlert(title, message) {
		if (!blinkInterval) {
			let isBlinking = false;
			blinkInterval = setInterval(() => {
				document.title = isBlinking ? originalTitle : "⚠️ ÚJ ÜZENET ÉRKEZETT!";
				isBlinking = !isBlinking;
			}, 1000);
		}
		if (Notification.permission === "granted") {
			new Notification(title, { body: message });
		}
	}

	function stopAlerts() {
		if (blinkInterval) {
			clearInterval(blinkInterval);
			blinkInterval = null;
			document.title = originalTitle;
		}
	}

	// --- Háttér fül időzítője ---
	function startBackgroundTimer() {
		stopBackgroundTimer();
		if (!isAlertEnabled) return;

		backgroundRefreshTimer = setInterval(() => {
			if (document.hidden) {
				fetchTicketsSilently();
			}
		}, REFRESH_INTERVAL);
	}

	function stopBackgroundTimer() {
		if (backgroundRefreshTimer) {
			clearInterval(backgroundRefreshTimer);
			backgroundRefreshTimer = null;
		}
	}

	// --- Inicializálás ---
	if (isAlertEnabled && Notification.permission !== "granted" && Notification.permission !== "denied") {
		Notification.requestPermission();
	}

	processTicketChanges(scanTicketsFromDOM(document));
	startBackgroundTimer();

	const targetTable = document.querySelector('table.list.queue.tickets');
	if (targetTable) {
		const observer = new MutationObserver(() => {
			processTicketChanges(scanTicketsFromDOM(document));
		});
		observer.observe(targetTable, { childList: true, subtree: true });
	}

	document.addEventListener('visibilitychange', () => {
		if (!document.hidden) {
			stopAlerts();
		}
	});

})();
