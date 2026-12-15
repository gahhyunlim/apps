// Checklist Apps Script 프로젝트의 Code.gs 에 붙여 둔 캘린더 앱 서버 코드 사본
// ───── 캘린더 앱 (letomakesmusic.com/apps/calendar) ─────
// 구글 캘린더를 직접 읽고 씀. 시트에는 아무것도 저장하지 않음
var CAL_TZ = 'Asia/Seoul';
function calT_(s) { return Utilities.parseDate(s.replace('T', ' '), CAL_TZ, 'yyyy-MM-dd HH:mm'); }
function calD_(s) { return Utilities.parseDate(s, Session.getScriptTimeZone(), 'yyyy-MM-dd'); }
function calNext_(s, n) { var d = calD_(s); d.setDate(d.getDate() + n); return d; }
function calFmtD_(d) { return Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd'); }
function calFmtT_(d) { return Utilities.formatDate(d, CAL_TZ, "yyyy-MM-dd'T'HH:mm"); }
function calStart_(ev) { return ev.isAllDayEvent() ? calFmtD_(ev.getAllDayStartDate()) : calFmtT_(ev.getStartTime()); }
function getCal(from, to) {   // from 포함, to 제외 (yyyy-MM-dd)
  var a = calT_(from + ' 00:00'), b = calT_(to + ' 00:00'), cals = [], events = [];
  CalendarApp.getAllCalendars().forEach(function (c) {
    var id = c.getId(), own = c.isOwnedByMe();
    cals.push({ id: id, name: c.getName(), own: own, hol: id.indexOf('#holiday@') >= 0, main: c.isMyPrimaryCalendar() });
    c.getEvents(a, b).forEach(function (ev) {
      var all = ev.isAllDayEvent();
      var o = { c: id, id: ev.getId(), t: ev.getTitle(), s: calStart_(ev), e: all ? calFmtD_(ev.getAllDayEndDate()) : calFmtT_(ev.getEndTime()) };
      if (all) o.a = 1;
      if (id.indexOf('#holiday@') >= 0 && String(ev.getDescription()).indexOf('기념일') === 0) o.n = 1;   // 이름만 보여주는 날 (빨간 날 아님)
      if (own) {
        if (ev.isRecurringEvent()) o.r = 1;
        var k = ev.getColor(), l = ev.getLocation(), d = ev.getDescription();
        if (k) o.k = k; if (l) o.l = l; if (d) o.d = d;
      }
      events.push(o);
    });
  });
  return { cals: cals, events: events };
}
function calFind_(ref) {   // 반복 일정은 id가 모두 같아서 시작 시각까지 맞춰 찾음
  var cal = CalendarApp.getCalendarById(ref.c), day = ref.s.slice(0, 10);
  if (!cal || !cal.isOwnedByMe()) throw new Error('수정할 수 없는 캘린더예요');
  var a = calT_(day + ' 00:00'), hit = cal.getEvents(a, new Date(a.getTime() + 864e5)).filter(function (ev) { return ev.getId() === ref.id && calStart_(ev) === ref.s; })[0];
  if (!hit) throw new Error('일정을 찾지 못했어요. 새로고침해 주세요');
  return hit;
}
function calCheck_(o) {
  if (!String(o.t || '').trim()) throw new Error('제목을 적어 주세요');
  if (o.a ? o.e <= o.s : o.e < o.s) throw new Error('끝나는 시간이 시작보다 빨라요');
}
function calAdd(o) {
  calCheck_(o);
  var cal = CalendarApp.getDefaultCalendar(), opt = { location: o.l || '', description: o.d || '' }, ev, rule = null;
  if (o.rep) {
    var R = CalendarApp.newRecurrence(), W = CalendarApp.Weekday;
    if (o.rep === 'day') rule = R.addDailyRule();
    else if (o.rep === 'wkday') rule = R.addWeeklyRule().onlyOnWeekdays([W.MONDAY, W.TUESDAY, W.WEDNESDAY, W.THURSDAY, W.FRIDAY]);
    else if (o.rep === 'week') rule = R.addWeeklyRule();
    else if (o.rep === 'month') rule = R.addMonthlyRule();
    else if (o.rep === 'year') rule = R.addYearlyRule();
    else throw new Error('알 수 없는 반복');
    if (o.until) rule = rule.until(calT_(o.until + ' 23:59'));
  }
  if (o.a) {
    var one = calFmtD_(calNext_(o.s, 1)) === o.e;
    if (rule) ev = one ? cal.createAllDayEventSeries(o.t, calD_(o.s), rule, opt) : cal.createAllDayEventSeries(o.t, calD_(o.s), calD_(o.e), rule, opt);
    else ev = one ? cal.createAllDayEvent(o.t, calD_(o.s), opt) : cal.createAllDayEvent(o.t, calD_(o.s), calD_(o.e), opt);
  } else ev = rule ? cal.createEventSeries(o.t, calT_(o.s), calT_(o.e), rule, opt) : cal.createEvent(o.t, calT_(o.s), calT_(o.e), opt);
  if (o.k) ev.setColor(o.k);
  return true;
}
function calEdit(ref, o, all) {   // all: 반복 전체(제목·색·장소·메모만). 날짜·시간은 그 일정 하나만
  var ev = calFind_(ref);
  calCheck_({ t: o.t, a: o.a, s: o.s || ref.s, e: o.e || '9999' });
  var x = all && ev.isRecurringEvent() ? ev.getEventSeries() : ev;
  if (!all && o.s) { if (o.a) ev.setAllDayDates(calD_(o.s), calD_(o.e)); else ev.setTime(calT_(o.s), calT_(o.e)); }
  if ('t' in o) x.setTitle(o.t);
  if ('l' in o) x.setLocation(o.l);
  if ('d' in o) x.setDescription(o.d);
  if (o.k) x.setColor(o.k);
  return true;
}
function calDel(ref, all) {
  var ev = calFind_(ref);
  if (all && ev.isRecurringEvent()) ev.getEventSeries().deleteEventSeries(); else ev.deleteEvent();
  return true;
}
