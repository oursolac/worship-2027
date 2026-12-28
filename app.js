// 🚨 1단계에서 복사한 Apps Script 웹 앱 URL을 아래 따옴표 안에 넣으세요!
var API_URL = 'https://script.google.com/macros/s/AKfycbwCKqb9xieFB_4cVbjt4tfa_pb3YqCyenI6y_37hPwCFXXHHtjpF2eotfuKGYbTMYbj8g/exec';

var TARGET_YEAR = 2027;
var specialDirectors = { 1:'수련회', 2:'채연', 3:'사론', 4:'소은', 5:'경진', 6:'혜찬', 7:'효진', 8:'태용', 9:'윤서', 10:'지혜', 11:'휘담', 12:'혜림' };

var allSheets = []; var currentDetailId = null;
var weeklyDateStr = ""; var nextWeeklyDateStr = ""; var weeklyDateObj = null;
var currentCalYear = TARGET_YEAR; var currentCalMonth = 0; 
var eventList = []; 
var weeklySetlistData = {}; var monthlySetlistData = {}; 

function pad2(n) { return n < 10 ? '0' + n : n; }

// Apps Script API 통신 함수 (CORS 오류 방지용 text/plain 전송)
function callApi(action, payload) {
  if (!API_URL || API_URL.indexOf('https://script.google.com') !== 0) {
    return Promise.reject(new Error('app.js 맨 위 API_URL에 Apps Script 웹 앱 주소를 입력해주세요.'));
  }
  var body = Object.assign({ action: action }, payload || {});
  return fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
    redirect: 'follow'
  })
  .then(function(res) {
    if (!res.ok) throw new Error('서버 응답 오류 (' + res.status + ')');
    return res.json();
  })
  .then(function(json) {
    if (!json.ok) throw new Error(json.error || '서버 처리 중 오류가 발생했습니다.');
    return json.data;
  });
}

var lastScrollTop = 0;
window.addEventListener("scroll", function() {
  var pageSheetMusic = document.getElementById('page-sheet-music');
  if (pageSheetMusic && pageSheetMusic.classList.contains('active')) {
    var st = window.pageYOffset || document.documentElement.scrollTop;
    var filters = document.getElementById('advanced-filters');
    if (st > lastScrollTop && st > 30) { if (filters && !filters.classList.contains('hidden')) filters.classList.add('hidden'); } 
    else if (st < lastScrollTop) { if (filters && filters.classList.contains('hidden')) filters.classList.remove('hidden'); }
    lastScrollTop = st <= 0 ? 0 : st;
  }
}, false);

function syncGalleryTopPadding() {
  var filters = document.getElementById('advanced-filters');
  var gallery = document.getElementById('gallery-container');
  if (filters && filters.firstElementChild && gallery) {
    var h = filters.firstElementChild.offsetHeight;
    if (h > 0) gallery.style.paddingTop = (h + 12) + 'px';
  }
}
window.addEventListener('resize', syncGalleryTopPadding);

function switchPage(pageId) {
  var pages = document.querySelectorAll('.page');
  for(var i=0; i<pages.length; i++) pages[i].classList.remove('active');
  document.getElementById(pageId).classList.add('active');
  
  var btns = document.querySelectorAll('.nav-btn');
  for(var j=0; j<btns.length; j++) btns[j].classList.remove('active-btn');
  document.getElementById(pageId === 'page-schedule' ? 'btn-schedule' : 'btn-sheet-music').classList.add('active-btn');
  
  window.scrollTo(0, 0);
  lastScrollTop = 0;

  if (pageId === 'page-sheet-music') {
    var filters = document.getElementById('advanced-filters');
    if (filters) filters.classList.remove('hidden');
    syncGalleryTopPadding();
  }
}

function initApp() {
  try { 
    initDates(); 
    loadWeeklySetlists(); 
    loadGallery(); 
    loadMonthlySetlists(); 
    loadEvents(); 
  } 
  catch(e) { console.error("오류 발생: " + e.message); }
}
if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', initApp); } else { initApp(); }

function populateDetailDropdowns() {
  var dateSelect = document.getElementById('detail-target-date'); var monthSelect = document.getElementById('detail-target-month');
  if(!dateSelect || !monthSelect) return;
  dateSelect.innerHTML = ''; monthSelect.innerHTML = '';
  var today = new Date(); var daysToAdd = today.getDay() !== 0 ? 7 - today.getDay() : 0;
  var nextSunday = new Date(today.getTime()); nextSunday.setDate(today.getDate() + daysToAdd);
  for(var i=0; i<8; i++) {
    var d = new Date(nextSunday.getTime()); d.setDate(d.getDate() + (i*7));
    var dStr = d.getFullYear() + "-" + pad2(d.getMonth()+1) + "-" + pad2(d.getDate());
    var label = (d.getMonth()+1) + "월 " + d.getDate() + "일 주일";
    if(dStr === weeklyDateStr) label = "이번 주 (" + label + ")"; else if (dStr === nextWeeklyDateStr) label = "다음 주 (" + label + ")";
    var opt = document.createElement('option'); opt.value = dStr; opt.innerText = label; dateSelect.appendChild(opt);
  }

  var baseM = (today.getFullYear() < TARGET_YEAR) ? 0 : (today.getFullYear() > TARGET_YEAR ? 11 : today.getMonth());
  var m1 = TARGET_YEAR + "-" + pad2(baseM + 1);
  var optsHtml = '<option value="' + m1 + '">' + TARGET_YEAR + '년 ' + (baseM + 1) + '월</option>';
  if (baseM < 11) {
    var m2 = TARGET_YEAR + "-" + pad2(baseM + 2);
    optsHtml += '<option value="' + m2 + '">' + TARGET_YEAR + '년 ' + (baseM + 2) + '월</option>';
  }
  monthSelect.innerHTML = optsHtml;
}

function initDates() {
  var today = new Date(); var daysToAdd = today.getDay() !== 0 ? 7 - today.getDay() : 0;
  weeklyDateObj = new Date(today.getTime()); weeklyDateObj.setDate(today.getDate() + daysToAdd);
  weeklyDateStr = weeklyDateObj.getFullYear() + "-" + pad2(weeklyDateObj.getMonth()+1) + "-" + pad2(weeklyDateObj.getDate());
  var nextWeekObj = new Date(weeklyDateObj.getTime()); nextWeekObj.setDate(nextWeekObj.getDate() + 7);
  nextWeeklyDateStr = nextWeekObj.getFullYear() + "-" + pad2(nextWeekObj.getMonth()+1) + "-" + pad2(nextWeekObj.getDate());

  document.getElementById('this-week-title').innerText = "이번 주 찬양 콘티 (" + (weeklyDateObj.getMonth()+1) + "/" + weeklyDateObj.getDate() + ")";
  document.getElementById('next-week-title').innerText = "다음 주 찬양 콘티 (" + (nextWeekObj.getMonth()+1) + "/" + nextWeekObj.getDate() + ")";
  
  currentCalYear = TARGET_YEAR;
  if (weeklyDateObj.getFullYear() < TARGET_YEAR) {
    currentCalMonth = 0;
  } else if (weeklyDateObj.getFullYear() > TARGET_YEAR) {
    currentCalMonth = 11;
  } else {
    var daysInMonth = new Date(TARGET_YEAR, weeklyDateObj.getMonth() + 1, 0).getDate();
    if (weeklyDateObj.getDate() + 7 > daysInMonth && weeklyDateObj.getMonth() < 11) {
      currentCalMonth = weeklyDateObj.getMonth() + 1;
    } else {
      currentCalMonth = weeklyDateObj.getMonth();
    }
  }

  var eventDateInput = document.getElementById('event-date');
  if (eventDateInput) {
    eventDateInput.min = TARGET_YEAR + "-01-01";
    eventDateInput.max = TARGET_YEAR + "-12-31";
  }
  
  populateDetailDropdowns(); updateHeaderUI(0); updateCalendarUI(); initSwipeTracker();
}

function updateHeaderUI(slideIndex) {
  var title = document.getElementById('main-header-title'); var subDate = document.getElementById('main-header-date');
  if(slideIndex === 0) { 
    title.innerText = '🗓️ 주간 스케줄';
    subDate.innerText = weeklyDateObj.getFullYear() + "년 " + (weeklyDateObj.getMonth()+1) + "월 " + weeklyDateObj.getDate() + "일"; 
    document.getElementById('dot-0').className = "dot active"; document.getElementById('dot-1').className = "dot"; 
  } else { 
    title.innerText = '🗓️ 월간 스케줄';
    subDate.innerText = currentCalYear + "년 " + (currentCalMonth + 1) + "월"; 
    document.getElementById('dot-0').className = "dot"; document.getElementById('dot-1').className = "dot active"; 
  }
}

function toggleScheduleView() { 
  var swipeArea = document.getElementById('schedule-swipe-area'); var slideWidth = swipeArea.clientWidth || window.innerWidth; 
  if(swipeArea.scrollLeft < slideWidth / 2) swipeArea.scrollTo({ left: slideWidth, behavior: 'smooth' }); else swipeArea.scrollTo({ left: 0, behavior: 'smooth' }); 
}

function initSwipeTracker() { 
  var swipeArea = document.getElementById('schedule-swipe-area'); 
  swipeArea.addEventListener('scroll', function() { 
    var width = swipeArea.clientWidth || window.innerWidth;
    if(width > 0) updateHeaderUI(Math.round(swipeArea.scrollLeft / width)); 
  }); 
  swipeArea.addEventListener('touchend', function() {
    setTimeout(function() {
      var width = swipeArea.clientWidth || window.innerWidth;
      if(width > 0) updateHeaderUI(Math.round(swipeArea.scrollLeft / width));
    }, 300);
  });
}

function changeMonth(dir) { 
  var nextMonth = currentCalMonth + dir;
  if (nextMonth < 0 || nextMonth > 11) return;
  currentCalYear = TARGET_YEAR;
  currentCalMonth = nextMonth;
  updateCalendarUI(); 
  renderMonthlySetlistUI();
  renderEventList();
  var title = document.getElementById('main-header-title'); 
  if (title.innerText.indexOf('월간') > -1) {
    document.getElementById('main-header-date').innerText = currentCalYear + "년 " + (currentCalMonth + 1) + "월"; 
  }
}

function renderSetlistYouTube(containerId, wrapperId, dataArr) {
  var container = document.getElementById(containerId); var wrapper = document.getElementById(wrapperId);
  if(!container || !wrapper) return;
  container.innerHTML = ''; var htmlCount = 0;
  for(var i=0; i<dataArr.length; i++) {
    var s = dataArr[i];
    var ytLink = s.youtube ? String(s.youtube).trim() : '';
    if(ytLink && ytLink !== 'undefined') {
      var ytMatch = ytLink.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
      if(ytMatch) {
        var html = '<div style="margin-bottom:15px;">';
        html += '<div class="youtube-container" style="border-radius:8px; overflow:hidden; box-shadow:0 4px 10px rgba(0,0,0,0.1);"><iframe src="https://www.youtube.com/embed/' + ytMatch[1] + '" allowfullscreen></iframe></div>';
        html += '</div>';
        container.innerHTML += html;
        htmlCount++;
      }
    }
  }
  wrapper.style.display = (htmlCount > 0) ? 'block' : 'none';
}

function loadWeeklySetlists() { 
  var reqDates = [weeklyDateStr, nextWeeklyDateStr];
  callApi('loadWeeklySetlists', { dateList: reqDates })
    .then(function(data) { weeklySetlistData = data || {}; renderWeeklySetlists(); })
    .catch(function(err) { console.error(err); });
}

function renderWeeklySetlists() { 
  renderSetlistYouTube('yt-this-week', 'yt-this-week-container', weeklySetlistData[weeklyDateStr] || []);
  renderSetlistYouTube('yt-next-week', 'yt-next-week-container', weeklySetlistData[nextWeeklyDateStr] || []);
  
  renderList('this-week-song-list', weeklySetlistData[weeklyDateStr] || [], weeklyDateStr, 'weekly'); 
  renderList('next-week-song-list', weeklySetlistData[nextWeeklyDateStr] || [], nextWeeklyDateStr, 'weekly'); 
}

function getActiveMonthStr() { return currentCalYear + "-" + pad2(currentCalMonth + 1); }

function loadMonthlySetlists() {
  callApi('loadMonthlySetlists')
    .then(function(data) { monthlySetlistData = data || {}; renderMonthlySetlistUI(); })
    .catch(function(err) { console.error(err); });
}

function renderMonthlySetlistUI() { 
  var mStr = getActiveMonthStr(); 
  var titleEl = document.getElementById('monthly-special-title');
  if(titleEl) titleEl.innerText = (currentCalMonth + 1) + "월";
  document.getElementById('special-director').innerText = specialDirectors[currentCalMonth + 1] || "다같이"; 
  
  renderSetlistYouTube('yt-monthly', 'yt-monthly-container', monthlySetlistData[mStr] || []);
  renderList('monthly-song-list', monthlySetlistData[mStr] || [], mStr, 'monthly'); 
}

var pressTimer; var isLongPress = false; var startY = 0; var startX = 0;
function startPress(e, title, dateKey, type, index) {
  isLongPress = false;
  if(e.type === 'touchstart') { startX = e.touches[0].clientX; startY = e.touches[0].clientY; }
  pressTimer = setTimeout(function() {
    isLongPress = true; showActionModal(title, dateKey, type, index);
  }, 500); 
}
function movePress(e) {
  if(e.type === 'touchmove') {
    var dx = Math.abs(e.touches[0].clientX - startX); var dy = Math.abs(e.touches[0].clientY - startY);
    if(dx > 10 || dy > 10) clearTimeout(pressTimer); 
  }
}
function cancelPress() { clearTimeout(pressTimer); }

function handleSongClick(e, title) {
  if(isLongPress) { e.preventDefault(); return; } 
  openSetlistSheetPopup(title);
}

function renderList(containerId, dataArr, dateKey, type) {
  var list = document.getElementById(containerId); if(!list) return; list.innerHTML = '';
  if(dataArr.length === 0) { list.innerHTML = '<li class="empty-msg" style="color:rgba(255,255,255,0.7);">아직 추가된 찬양이 없습니다.</li>'; return; }
  for(var i=0; i<dataArr.length; i++) {
    var s = dataArr[i]; var li = document.createElement('li'); li.className = 'song-item'; 
    li.style.padding = "15px 0"; 
    li.setAttribute('data-title', s.title); li.setAttribute('data-url', s.url || ''); li.setAttribute('data-youtube', s.youtube || '');
    
    var safeAttrTitle = String(s.title || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    var html = '<span style="-webkit-user-select:none; user-select:none; font-weight:bold; color:inherit; display:block; width:100%; cursor:pointer;" ';
    html += 'ontouchstart="startPress(event, \'' + safeAttrTitle + '\', \'' + dateKey + '\', \'' + type + '\', ' + i + ')" ';
    html += 'ontouchmove="movePress(event)" ';
    html += 'ontouchend="cancelPress()" ';
    html += 'onmousedown="startPress(event, \'' + safeAttrTitle + '\', \'' + dateKey + '\', \'' + type + '\', ' + i + ')" ';
    html += 'onmouseup="cancelPress()" ';
    html += 'onmouseleave="cancelPress()" ';
    html += 'onclick="handleSongClick(event, \'' + safeAttrTitle + '\')">🎵 ' + s.title + '</span>';
    
    li.innerHTML = html; list.appendChild(li);
  }
}

var actionTarget = { title: '', dateKey: '', type: '', index: -1 };
function showActionModal(title, dateKey, type, index) { actionTarget = { title: title, dateKey: dateKey, type: type, index: index }; document.getElementById('action-title').innerText = "🎵 " + title; document.getElementById('action-modal').style.display = 'block'; }
function closeActionModal() { document.getElementById('action-modal').style.display = 'none'; }

function confirmDeleteSong() {
  if(confirm('이 곡을 콘티에서 완전히 삭제하시겠습니까?')) {
    var dStr = actionTarget.dateKey; var idx = actionTarget.index;
    if(actionTarget.type === 'weekly') {
      weeklySetlistData[dStr].splice(idx, 1);
      renderWeeklySetlists();
      callApi('saveWeeklySetlist', { dateStr: dStr, setlistData: weeklySetlistData[dStr] }).catch(function(err) { alert('저장 실패: ' + err.message); });
    } else {
      monthlySetlistData[dStr].splice(idx, 1);
      renderMonthlySetlistUI();
      callApi('saveMonthlySetlist', { monthStr: dStr, setlistData: monthlySetlistData[dStr] }).catch(function(err) { alert('저장 실패: ' + err.message); });
    }
    closeActionModal();
  }
}

function openMiniDB() { closeActionModal(); document.getElementById('minidb-modal').style.display = 'flex'; document.getElementById('minidb-search').value = ''; renderMiniDB(allSheets); }
function renderMiniDB(sheets) {
  var list = document.getElementById('minidb-list'); list.innerHTML = '';
  if(sheets.length === 0) { list.innerHTML = '<p class="empty-msg">검색된 악보가 없습니다.</p>'; return; }
  sheets.forEach(function(song) {
    var div = document.createElement('div'); div.className = 'minidb-item'; div.innerHTML = '<span>🎵 ' + (song.title || '제목 없음') + '</span>';
    div.onclick = function() { replaceSong(song); }; list.appendChild(div);
  });
}
function filterMiniDB() { var search = document.getElementById('minidb-search').value.toLowerCase().trim(); var filtered = allSheets.filter(function(s) { return String(s.title || '').toLowerCase().indexOf(search) > -1; }); renderMiniDB(filtered); }

function replaceSong(newSong) {
  var dStr = actionTarget.dateKey; var idx = actionTarget.index; var primaryUrl = (newSong.files && newSong.files.length > 0) ? newSong.files[0].url : '';
  var newEntry = { title: newSong.title, url: primaryUrl, youtube: newSong.tags.youtube || '' };
  if(actionTarget.type === 'weekly') {
    weeklySetlistData[dStr][idx] = newEntry;
    renderWeeklySetlists();
    callApi('saveWeeklySetlist', { dateStr: dStr, setlistData: weeklySetlistData[dStr] }).catch(function(err) { alert('저장 실패: ' + err.message); });
  } else {
    monthlySetlistData[dStr][idx] = newEntry;
    renderMonthlySetlistUI();
    callApi('saveMonthlySetlist', { monthStr: dStr, setlistData: monthlySetlistData[dStr] }).catch(function(err) { alert('저장 실패: ' + err.message); });
  }
  document.getElementById('minidb-modal').style.display = 'none';
}

function openSetlistSheetPopup(title) {
  var song = null; for(var i=0; i<allSheets.length; i++) { if(allSheets[i].title === title) { song = allSheets[i]; break; } }
  var viewerBox = document.getElementById('setlist-sheet-content'); document.getElementById('setlist-sheet-title').innerText = title; viewerBox.innerHTML = '';
  if(song && song.files && song.files.length > 0) {
     song.files.forEach(function(f) {
       var downloadUrl = 'https://drive.google.com/uc?export=download&id=' + f.id;
       if (f.isPdf) {
         viewerBox.innerHTML += '<div style="margin-bottom:15px;"><a href="' + downloadUrl + '" target="_blank" rel="noopener noreferrer" style="display:block; background:#e2e8f0; color:#333; text-align:center; padding:10px; border-radius:8px; text-decoration:none; font-weight:bold; margin-bottom:8px;">⬇️ PDF 파일 다운로드</a><iframe src="' + f.previewUrl + '" style="width:100%; height:50vh; border:none; border-radius:8px; background:#eee;"></iframe></div>';
       } else {
         viewerBox.innerHTML += '<a href="' + downloadUrl + '" target="_blank" rel="noopener noreferrer" style="display:block;"><img src="' + f.imgUrl + '" style="width:100%; border-radius:8px; border:1px solid #ddd; margin-bottom:10px; cursor:pointer; box-shadow:0 2px 4px rgba(0,0,0,0.1);"></a>';
       }
     });
  } else {
    viewerBox.innerHTML = '<p style="color:#666; text-align:center; margin-top:20px;">악보 데이터가 존재하지 않습니다.<br>(악보 모음에서 다시 추가해주세요.)</p>';
  }
  document.getElementById('setlist-sheet-modal').style.display = 'block';
}

function updateCalendarUI() {
  var y = currentCalYear; var m = currentCalMonth;
  document.getElementById('calendar-month-title').innerText = y + "년 " + (m+1) + "월";

  var calBtns = document.querySelectorAll('#calendar-section button');
  if (calBtns.length >= 2) {
    calBtns[0].style.opacity = (m === 0) ? '0.2' : '1';
    calBtns[0].disabled = (m === 0);
    calBtns[1].style.opacity = (m === 11) ? '0.2' : '1';
    calBtns[1].disabled = (m === 11);
  }

  var firstDay = new Date(y, m, 1).getDay(); var lastDate = new Date(y, m+1, 0).getDate();
  var now = new Date(); var todayStr = now.getFullYear() + "-" + pad2(now.getMonth()+1) + "-" + pad2(now.getDate());
  
  var calHtml = '<div class="cal-grid"><div class="cal-header" style="color:#d32f2f;">일</div><div class="cal-header">월</div><div class="cal-header">화</div><div class="cal-header">수</div><div class="cal-header">목</div><div class="cal-header">금</div><div class="cal-header" style="color:#1976d2;">토</div>';
  for(var i=0; i<firstDay; i++) { calHtml += '<div class="cal-day empty"></div>'; }
  for(var d=1; d<=lastDate; d++) {
    var dStr = y + "-" + pad2(m+1) + "-" + pad2(d); var classNames = "cal-day"; if(dStr === todayStr) classNames += " today";
    var dotsHtml = ''; var hasEvent = false; for(var e=0; e<eventList.length; e++) { if(eventList[e].date === dStr) hasEvent = true; }
    if(hasEvent) dotsHtml += '<div class="cal-dot dot-evt"></div>';
    calHtml += '<div class="' + classNames + '" onclick="scrollToDate(\'' + dStr + '\')">' + d + '<div class="cal-dots">' + dotsHtml + '</div></div>';
  }
  calHtml += '</div>'; document.getElementById('calendar-container').innerHTML = calHtml;
}

function scrollToDate(dateStr) { var isEvt = false; for(var i=0; i<eventList.length; i++) { if(eventList[i].date === dateStr) isEvt = true; } if(isEvt) document.getElementById('section-monthly-events').scrollIntoView({ behavior: 'smooth' }); }
function toggleEventInput() { var area = document.getElementById('event-input-area'); area.style.display = area.style.display === 'none' ? 'block' : 'none'; }

function loadEvents() {
  callApi('loadEvents')
    .then(function(data) {
      eventList = data || [];
      renderEventList();
      updateCalendarUI();
    })
    .catch(function(err) { console.error(err); });
}

var eventPressTimer; var isEventLongPress = false; var eStartY = 0; var eStartX = 0; var eventActionTarget = -1;
function startEventPress(e, index) {
  isEventLongPress = false;
  if(e.type === 'touchstart') { eStartX = e.touches[0].clientX; eStartY = e.touches[0].clientY; }
  eventPressTimer = setTimeout(function() {
    isEventLongPress = true; showEventActionModal(index);
  }, 500); 
}
function moveEventPress(e) {
  if(e.type === 'touchmove') {
    var dx = Math.abs(e.touches[0].clientX - eStartX); var dy = Math.abs(e.touches[0].clientY - eStartY);
    if(dx > 10 || dy > 10) clearTimeout(eventPressTimer); 
  }
}
function cancelEventPress() { clearTimeout(eventPressTimer); }
function handleEventClick(e, index) { if(isEventLongPress) { e.preventDefault(); return; } }

function showEventActionModal(index) {
  eventActionTarget = index;
  document.getElementById('event-action-title').innerText = "📅 " + eventList[index].title;
  document.getElementById('event-action-modal').style.display = 'block';
}
function closeEventActionModal() { document.getElementById('event-action-modal').style.display = 'none'; }

function confirmDeleteEvent() {
  if(confirm('이 일정을 삭제하시겠습니까?')) {
    eventList.splice(eventActionTarget, 1);
    renderEventList();
    updateCalendarUI();
    callApi('saveEvents', { eventData: eventList }).catch(function(err) { alert('저장 실패: ' + err.message); });
    closeEventActionModal();
  }
}

function editEventPrompt() {
  var ev = eventList[eventActionTarget]; var newTitle = prompt('일정 내용 수정:', ev.title);
  if(newTitle && newTitle.trim() !== '') {
    eventList[eventActionTarget].title = newTitle.trim();
    renderEventList();
    updateCalendarUI();
    callApi('saveEvents', { eventData: eventList }).catch(function(err) { alert('저장 실패: ' + err.message); });
    closeEventActionModal();
  } else { closeEventActionModal(); }
}

function renderEventList() {
  var list = document.getElementById('event-list');
  if (!list) return;
  list.innerHTML = '';

  eventList.sort(function(a, b) { return String(a.date || '').localeCompare(String(b.date || '')); });

  var activeMonth = getActiveMonthStr();
  var hasItems = false;

  for(var idx=0; idx<eventList.length; idx++) {
    var ev = eventList[idx];
    if (!ev.date || String(ev.date).indexOf(activeMonth) !== 0) continue;

    hasItems = true;
    var li = document.createElement('li'); li.className = 'song-item';
    var icon = ev.category==='연습' ? '🎸' : (ev.category==='행사' ? '🎉' : '🗣️');
    
    var html = '<span style="-webkit-user-select:none; user-select:none; font-weight:bold; color:inherit; display:block; width:100%; cursor:pointer;" ';
    html += 'ontouchstart="startEventPress(event, ' + idx + ')" ontouchmove="moveEventPress(event)" ontouchend="cancelEventPress()" ';
    html += 'onmousedown="startEventPress(event, ' + idx + ')" onmouseup="cancelEventPress()" onmouseleave="cancelEventPress()" ';
    html += 'onclick="handleEventClick(event, ' + idx + ')">';
    html += '<b style="color:#c8e6c9; margin-right:5px;">[' + ev.date.substring(5).replace('-','/') + ' ' + icon + ']</b> ' + ev.title + '</span>';
    
    li.innerHTML = html; list.appendChild(li);
  }

  if (!hasItems) {
    list.innerHTML = '<li class="empty-msg" style="color:rgba(255,255,255,0.8);">' + (currentCalMonth + 1) + '월에 등록된 일정이 없습니다.</li>';
  }
}

function addEventUI() {
  var d = document.getElementById('event-date').value; var c = document.getElementById('event-category').value; var t = document.getElementById('event-title').value.trim();
  if(!d || !t) return alert("날짜와 내용을 모두 입력해주세요!");
  eventList.push({ date: d, category: c, title: t }); document.getElementById('event-title').value = '';
  toggleEventInput();
  renderEventList();
  updateCalendarUI();
  callApi('saveEvents', { eventData: eventList }).catch(function(err) { alert("저장 실패: " + err.message); });
}

function loadGallery() { 
  var container = document.getElementById('gallery-container'); 
  container.innerHTML = '<p style="text-align:center; color:#999; margin-top:30px;">데이터를 불러오는 중입니다...</p>'; 
  callApi('getFilesAndTags')
    .then(function(data) { 
      allSheets = data || []; 
      renderGallery(allSheets); 
    })
    .catch(function(err) { 
      container.innerHTML = '<p style="color:red; text-align:center;">실패: ' + err.message + '</p>'; 
    }); 
}

function renderGallery(sheets) { 
  var container = document.getElementById('gallery-container'); 
  container.innerHTML = ''; 
  if(sheets.length === 0) { 
    container.innerHTML = '<p style="text-align:center; color:#999; margin-top:20px;">조건에 맞는 악보가 없습니다.</p>'; 
    return; 
  } 
  
  sheets.forEach(function(song) { 
    var div = document.createElement('div'); 
    div.className = 'list-card'; 
    div.onclick = function() { openDetail(song); }; 
    
    var tagHtml = ''; 
    if(song.tags.key) tagHtml += '<span class="badge" style="background:#eaf4ff; color:#4a90e2; font-weight:bold;">' + song.tags.key + '</span>'; 
    if(song.tags.type) tagHtml += '<span class="badge">' + song.tags.type + '</span>'; 
    if(song.tags.mood) { 
      song.tags.mood.split(',').forEach(function(m) { 
        if(m.trim()) tagHtml += '<span class="badge">#' + m.trim() + '</span>'; 
      }); 
    } 
    
    div.innerHTML = '<div class="list-info"><h3 class="list-title">' + (song.title || '제목 없음') + '</h3><div class="list-tags">' + tagHtml + '</div></div>'; 
    container.appendChild(div); 
  }); 
}

function toggleFilterTag(btn) { 
  btn.className = btn.className.indexOf('active') > -1 ? 'tag-btn' : 'tag-btn active'; 
  filterGallery(); 
}

function filterGallery() { 
  try {
    var searchInput = document.getElementById('search-input');
    var search = searchInput ? searchInput.value.toLowerCase().trim() : ''; 
    var fKeyInput = document.getElementById('filter-key');
    var fKey = fKeyInput ? fKeyInput.value : ''; 
    var fTypeInput = document.getElementById('filter-type');
    var fType = fTypeInput ? fTypeInput.value : ''; 
    
    var filterMoodDiv = document.getElementById('filter-mood');
    var activeMoods = []; 
    if (filterMoodDiv) {
      var activeBtnNodes = filterMoodDiv.querySelectorAll('.tag-btn.active'); 
      for(var i=0; i<activeBtnNodes.length; i++) {
        activeMoods.push(activeBtnNodes[i].innerText.trim());
      }
    }
    
    var filtered = [];
    for(var j=0; j<allSheets.length; j++) {
      var s = allSheets[j]; 
      var keep = true; 
      
      var safeTitle = String(s.title || '').toLowerCase();
      if (search && safeTitle.indexOf(search) === -1) keep = false; 
      
      var safeKey = String(s.tags.key || '');
      if (fKey && safeKey !== fKey) keep = false; 
      
      var safeType = String(s.tags.type || '');
      if (fType && safeType !== fType) keep = false; 
      
      if (activeMoods.length > 0) { 
        var safeMood = String(s.tags.mood || '');
        if (!safeMood) {
          keep = false; 
        } else { 
          var sheetMoods = safeMood.split(','); 
          var hasMatch = false; 
          for(var k=0; k<activeMoods.length; k++) { 
            for(var l=0; l<sheetMoods.length; l++) { 
              if(sheetMoods[l].trim() === activeMoods[k]) hasMatch = true; 
            } 
          } 
          if (!hasMatch) keep = false; 
        }
      } 
      if(keep) filtered.push(s);
    } 
    renderGallery(filtered); 
  } catch(e) { console.error("검색 엔진 오류: ", e); }
}

function openDetail(song) {
  currentDetailId = song.id;
  document.getElementById('detail-title').innerText = song.title || '제목 없음';
  
  var tagHtml = ''; 
  if(song.tags.key) tagHtml += '<b style="color:#4a90e2; margin-right:8px; font-size:15px;">[' + song.tags.key + ']</b>'; 
  if(song.tags.type) tagHtml += '<span style="background:#e0e0e0; padding:3px 8px; border-radius:12px; margin-right:8px; font-size:12px;">' + song.tags.type + '</span>'; 
  if(song.tags.mood) { 
    song.tags.mood.split(',').forEach(function(m) { 
      if(m.trim()) tagHtml += '<span style="color:#777; margin-right:5px; font-size:13px;">#' + m.trim() + '</span>'; 
    }); 
  } 
  document.getElementById('detail-tags').innerHTML = tagHtml;

  var memoBox = document.getElementById('detail-memo-box');
  if(song.tags.memo) { 
    memoBox.innerText = song.tags.memo; 
    memoBox.style.display = 'block'; 
  } else { 
    memoBox.style.display = 'none'; 
  }

  var ytBox = document.getElementById('detail-youtube-box');
  var iframeBox = document.getElementById('detail-youtube-iframe-box');
  if(song.tags.youtube) {
    ytBox.style.display = 'block';
    document.getElementById('detail-youtube-link').href = song.tags.youtube;
    var ytMatch = song.tags.youtube.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
    if(ytMatch) iframeBox.innerHTML = '<iframe src="https://www.youtube.com/embed/' + ytMatch[1] + '" allowfullscreen></iframe>';
    else iframeBox.innerHTML = '<p style="color:white; text-align:center; padding:20px;">유튜브 링크 형식이 올바르지 않습니다.</p>';
  } else { 
    ytBox.style.display = 'none'; 
    iframeBox.innerHTML = ''; 
  }

  var viewerBox = document.getElementById('detail-viewer-box');
  viewerBox.innerHTML = '';
  
  if(song.files) {
    var hasImage = false;
    for(var i=0; i<song.files.length; i++) {
      if(!song.files[i].isPdf) hasImage = true;
    }
    
    if(hasImage) {
      viewerBox.innerHTML += '<p style="font-size:12px; color:#4a90e2; text-align:center; margin:0 0 10px 0; background:#eaf4ff; padding:8px; border-radius:8px;">👆 이미지를 터치하면 원본이 저장(다운로드)됩니다.</p>';
    }

    song.files.forEach(function(f) {
      var downloadUrl = 'https://drive.google.com/uc?export=download&id=' + f.id;
      if (f.isPdf) {
        viewerBox.innerHTML += '<div style="margin-bottom:15px;"><a href="' + downloadUrl + '" target="_blank" rel="noopener noreferrer" style="display:block; background:#e2e8f0; color:#333; text-align:center; padding:10px; border-radius:8px; text-decoration:none; font-weight:bold; margin-bottom:8px;">⬇️ PDF 파일 다운로드</a><iframe src="' + f.previewUrl + '" style="width:100%; height:65vh; border:none; border-radius:8px; background:#eee;"></iframe></div>';
      } else {
        viewerBox.innerHTML += '<a href="' + downloadUrl + '" target="_blank" rel="noopener noreferrer" style="display:block;"><img src="' + f.imgUrl + '" style="width:100%; border-radius:8px; border:1px solid #ddd; margin-bottom:10px; cursor:pointer; box-shadow:0 2px 4px rgba(0,0,0,0.1);"></a>';
      }
    });
  }

  document.getElementById('page-detail').classList.add('active');
}

function closeDetail() { 
  document.getElementById('page-detail').classList.remove('active'); 
  document.getElementById('detail-viewer-box').innerHTML = ""; 
  document.getElementById('detail-youtube-iframe-box').innerHTML = ""; 
}

function getSongById(id) {
  for(var i=0; i<allSheets.length; i++) {
    if(allSheets[i].id === id) return allSheets[i];
  }
  return null;
}

function showEditDetail() {
  var song = getSongById(currentDetailId); 
  if(!song) return;
  
  document.getElementById('edit-title-input').value = song.title || '';
  document.getElementById('edit-key').value = song.tags.key || '';
  document.getElementById('edit-type').value = song.tags.type || '';
  document.getElementById('edit-youtube').value = song.tags.youtube || '';
  document.getElementById('edit-memo').value = song.tags.memo || '';
  
  var editBtns = document.querySelectorAll('#edit-mood .tag-btn');
  for(var b=0; b<editBtns.length; b++) { 
    var btn = editBtns[b]; 
    if(song.tags.mood && song.tags.mood.indexOf(btn.innerText) > -1) btn.className = 'tag-btn active'; 
    else btn.className = 'tag-btn'; 
  }
  document.getElementById('edit-modal').style.display = 'block';
}

function saveDetailEdit() {
  var btn = document.getElementById('save-tag-btn'); 
  btn.innerText = '저장 중...'; 
  btn.disabled = true; 
  
  var title = document.getElementById('edit-title-input').value.trim();
  var k = document.getElementById('edit-key').value; 
  var t = document.getElementById('edit-type').value; 
  var yt = document.getElementById('edit-youtube').value.trim(); 
  var memo = document.getElementById('edit-memo').value.trim();
  
  var activeNodes = document.getElementById('edit-mood').querySelectorAll('.tag-btn.active'); 
  var activeMoodsArr = []; 
  for(var i=0; i<activeNodes.length; i++) activeMoodsArr.push(activeNodes[i].innerText); 
  var mood = activeMoodsArr.join(','); 
  
  callApi('saveTags', { songId: currentDetailId, title: title, mood: mood, key: k, type: t, memo: memo, youtube: yt })
    .then(function() { 
      alert('수정 완료!'); 
      btn.innerText = '변경사항 저장'; 
      btn.disabled = false; 
      
      var song = getSongById(currentDetailId);
      if(song) { 
        song.title = title; 
        song.tags.key = k; 
        song.tags.type = t; 
        song.tags.mood = mood; 
        song.tags.youtube = yt; 
        song.tags.memo = memo; 
      }
      document.getElementById('edit-modal').style.display = 'none';
      openDetail(song); 
      filterGallery(); 
    })
    .catch(function(err) {
      btn.innerText = '변경사항 저장';
      btn.disabled = false;
      alert('수정 저장 실패: ' + err.message);
    });
}

function addDetailToRegularSetlist() {
  var song = getSongById(currentDetailId); 
  if(!song) return;
  var primaryUrl = (song.files && song.files.length > 0) ? song.files[0].url : '';
  
  var dStr = document.getElementById('detail-target-date').value;
  if(!dStr) return alert("날짜를 선택해주세요.");

  if(!weeklySetlistData[dStr]) weeklySetlistData[dStr] = [];
  weeklySetlistData[dStr].push({ title: song.title, url: primaryUrl, youtube: song.tags.youtube });
  renderWeeklySetlists();
  callApi('saveWeeklySetlist', { dateStr: dStr, setlistData: weeklySetlistData[dStr] })
    .then(function() { alert(dStr + ' 주일 콘티에 추가되었습니다!'); })
    .catch(function(err) { alert('저장 실패: ' + err.message); });
}

function addDetailToSpecialSetlist() {
  var song = getSongById(currentDetailId); 
  if(!song) return;
  var primaryUrl = (song.files && song.files.length > 0) ? song.files[0].url : '';
  
  var mStr = document.getElementById('detail-target-month').value;
  if(!mStr) return alert("월을 선택해주세요.");

  if(!monthlySetlistData[mStr]) monthlySetlistData[mStr] = [];
  monthlySetlistData[mStr].push({ title: song.title, url: primaryUrl, youtube: song.tags.youtube });
  renderMonthlySetlistUI();
  callApi('saveMonthlySetlist', { monthStr: mStr, setlistData: monthlySetlistData[mStr] })
    .then(function() { alert(mStr + ' 특별 찬양 콘티에 추가되었습니다!'); })
    .catch(function(err) { alert('저장 실패: ' + err.message); });
}

function openUploadModal() { 
  document.getElementById('upload-modal').style.display = 'block'; 
} 

function updateFileLabel(input) {
  var label = document.getElementById('file-label');
  if (input.files.length > 0) {
    label.innerText = input.files.length + "개의 파일이 선택됨";
    if(input.id === 'sheet-image-files') document.getElementById('sheet-pdf-file').value = '';
    else document.getElementById('sheet-image-files').value = '';
  } else { 
    label.innerText = "선택된 파일이 없습니다."; 
  }
}

function uploadSheet() { 
  var t = document.getElementById('sheet-title').value.trim(); 
  var imgInput = document.getElementById('sheet-image-files');
  var pdfInput = document.getElementById('sheet-pdf-file');
  var selectedFiles = imgInput.files.length > 0 ? imgInput.files : pdfInput.files;
  
  if(!t || selectedFiles.length === 0) return alert('제목과 파일을 확인하세요.'); 
  
  var btn = document.getElementById('upload-btn'); 
  btn.innerText = '파일 읽는 중...'; 
  btn.disabled = true; 
  
  var fileDataArray = [];
  var filesRead = 0;

  for (var i = 0; i < selectedFiles.length; i++) {
    (function(file, index) {
      var r = new FileReader();
      r.onloadend = function() {
        fileDataArray.push({
          dataURI: r.result,
          filename: t + '_' + (index + 1) + '.' + file.name.split('.').pop()
        });
        filesRead++;
        if (filesRead === selectedFiles.length) {
          btn.innerText = '서버에 올리는 중... (조금 걸려요)';
          callApi('uploadFiles', { filesArr: fileDataArray, title: t })
            .then(function() {
              btn.innerText = '서버에 업로드하기'; 
              btn.disabled = false;
              document.getElementById('upload-modal').style.display = 'none';
              alert('\'' + t + '\' 업로드 완료! 악보 데이터를 다시 불러옵니다.');
              document.getElementById('sheet-title').value = ''; 
              imgInput.value = ''; 
              pdfInput.value = '';
              document.getElementById('file-label').innerText = '선택된 파일이 없습니다.';
              loadGallery(); 
            })
            .catch(function(err) {
              btn.innerText = '서버에 업로드하기'; 
              btn.disabled = false;
              alert("업로드 중 오류가 발생했습니다:\n" + err.message);
            });
        }
      };
      r.readAsDataURL(file);
    })(selectedFiles[i], i);
  }
}
