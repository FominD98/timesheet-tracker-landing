/* Timesheet Tracker free tools: Jira time format converter and weekly work hours calculator. No dependencies. */
(function () {
	'use strict';

	const $ = (sel, root) => (root || document).querySelector(sel);
	const pad = (n) => String(n).padStart(2, '0');
	const hm = (min) => {
		const sign = min < 0 ? '-' : '';
		min = Math.abs(Math.round(min));
		return sign + Math.floor(min / 60) + ':' + pad(min % 60);
	};
	const dec = (min) => (Math.round((min / 60) * 100) / 100).toString();
	const track = (goal) => {
		if (typeof window.ym === 'function') window.ym(113838536, 'reachGoal', goal);
	};

	/* ---------- Jira time format converter ---------- */
	const jira = $('#jira-tool');
	if (jira) {
		const input = $('#jt-input', jira);
		const hpd = $('#jt-hpd', jira);
		const dpw = $('#jt-dpw', jira);
		const err = $('.err', jira);
		const out = {
			hours: $('#jt-hours', jira),
			hm: $('#jt-hm', jira),
			jira: $('#jt-jira', jira),
			secs: $('#jt-secs', jira),
			days: $('#jt-days', jira),
		};
		let used = false;

		// Parses "1w 2d 3h 30m", "2h30m", "1.5h", "90m" or a bare number of hours ("7.5", "7,5", "7:30").
		const parse = (text, minPerDay, minPerWeek) => {
			const s = text.trim().toLowerCase().replace(/,/g, '.');
			if (!s) return null;
			const clock = s.match(/^(\d+):([0-5]?\d)$/);
			if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
			if (/^\d+(\.\d+)?$/.test(s)) return Number(s) * 60;
			const re = /(\d+(?:\.\d+)?)\s*(w|d|h|m)(?![a-z])/g;
			let total = 0;
			let consumed = '';
			let m;
			while ((m = re.exec(s))) {
				const v = Number(m[1]);
				total += m[2] === 'w' ? v * minPerWeek : m[2] === 'd' ? v * minPerDay : m[2] === 'h' ? v * 60 : v;
				consumed += m[0];
			}
			if (consumed.replace(/\s/g, '') !== s.replace(/\s/g, '')) return NaN;
			return total;
		};

		// Formats minutes the way Jira displays them with the given working-time settings.
		const toJira = (min, minPerDay, minPerWeek) => {
			min = Math.round(min);
			if (min <= 0) return '0m';
			const parts = [];
			const w = Math.floor(min / minPerWeek);
			min -= w * minPerWeek;
			const d = Math.floor(min / minPerDay);
			min -= d * minPerDay;
			const h = Math.floor(min / 60);
			const m = min - h * 60;
			if (w) parts.push(w + 'w');
			if (d) parts.push(d + 'd');
			if (h) parts.push(h + 'h');
			if (m) parts.push(m + 'm');
			return parts.join(' ');
		};

		const run = () => {
			const minPerDay = Math.max(1, Number(hpd.value.replace(',', '.')) || 8) * 60;
			const minPerWeek = Math.max(1, Number(dpw.value.replace(',', '.')) || 5) * minPerDay;
			const total = parse(input.value, minPerDay, minPerWeek);
			if (total === null) {
				err.textContent = '';
				Object.values(out).forEach((el) => (el.textContent = '—'));
				return;
			}
			if (Number.isNaN(total)) {
				err.textContent = 'Use Jira units: w, d, h, m — for example 1w 2d 3h 30m — or plain hours like 7.5 or 7:30.';
				Object.values(out).forEach((el) => (el.textContent = '—'));
				return;
			}
			err.textContent = '';
			out.hours.textContent = dec(total);
			out.hm.textContent = hm(total);
			out.jira.textContent = toJira(total, minPerDay, minPerWeek);
			out.secs.textContent = String(Math.round(total * 60));
			out.days.textContent = (Math.round((total / minPerDay) * 100) / 100).toString();
			if (!used) {
				used = true;
				track('tool_jira_time');
			}
		};
		[input, hpd, dpw].forEach((el) => el.addEventListener('input', run));
		jira.querySelectorAll('[data-example]').forEach((b) =>
			b.addEventListener('click', () => {
				input.value = b.dataset.example;
				run();
			}),
		);
		run();
	}

	/* ---------- weekly work hours calculator ---------- */
	const week = $('#hours-tool');
	if (week) {
		const rows = Array.from(week.querySelectorAll('tbody tr'));
		const totalEl = $('#wh-total', week);
		const totalDecEl = $('#wh-total-dec', week);
		const overEl = $('#wh-over', week);
		const payEl = $('#wh-pay', week);
		const limit = $('#wh-limit', week);
		const rate = $('#wh-rate', week);
		let used = false;

		const toMin = (v) => {
			const m = /^(\d{1,2}):(\d{2})$/.exec(v || '');
			return m ? Number(m[1]) * 60 + Number(m[2]) : null;
		};
		const dayMinutes = (tr) => {
			const start = toMin($('.start', tr).value);
			const end = toMin($('.end', tr).value);
			const brk = Math.max(0, Number(($('.brk', tr).value || '0').replace(',', '.')) || 0);
			if (start === null || end === null) return 0;
			let span = end - start;
			if (span < 0) span += 24 * 60; // overnight shift
			return Math.max(0, span - brk);
		};

		const run = () => {
			let total = 0;
			rows.forEach((tr) => {
				const m = dayMinutes(tr);
				total += m;
				$('.h', tr).textContent = m ? hm(m) : '—';
			});
			const lim = Math.max(0, Number((limit.value || '40').replace(',', '.')) || 0) * 60;
			const r = Number((rate.value || '').replace(',', '.'));
			totalEl.textContent = hm(total);
			totalDecEl.textContent = dec(total);
			overEl.textContent = total > lim ? hm(total - lim) : '0:00';
			payEl.textContent = r > 0 ? (Math.round((total / 60) * r * 100) / 100).toFixed(2) : '—';
			if (!used && total > 0) {
				used = true;
				track('tool_work_hours');
			}
		};
		week.addEventListener('input', run);

		$('#wh-clear', week).addEventListener('click', () => {
			week.querySelectorAll('tbody input').forEach((i) => (i.value = ''));
			run();
		});

		$('#wh-csv', week).addEventListener('click', () => {
			const lines = [['Day', 'Start', 'End', 'Break (min)', 'Hours (h:mm)', 'Hours (decimal)']];
			rows.forEach((tr) => {
				const m = dayMinutes(tr);
				lines.push([tr.dataset.day, $('.start', tr).value, $('.end', tr).value, $('.brk', tr).value, m ? hm(m) : '', m ? dec(m) : '']);
			});
			lines.push(['Total', '', '', '', totalEl.textContent, totalDecEl.textContent]);
			const csv = lines.map((l) => l.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\r\n');
			const a = document.createElement('a');
			a.href = URL.createObjectURL(new Blob(['﻿' + csv], {type: 'text/csv;charset=utf-8'}));
			a.download = 'weekly-timesheet.csv';
			document.body.appendChild(a);
			a.click();
			setTimeout(() => {
				URL.revokeObjectURL(a.href);
				a.remove();
			}, 0);
			track('tool_work_hours_csv');
		});
		run();
	}
})();
