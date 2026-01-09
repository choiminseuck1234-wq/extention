// 나이스 출결 자동 입력 Content Script

console.log('나이스 출결 자동 입력 확장 프로그램이 로드되었습니다.');

// 페이지에서 보내는 메시지 수신 (출결 데이터 저장용)
window.addEventListener('message', (event) => {
  console.log('[Content Script] 메시지 수신:', event.data);

  // 같은 origin에서만 수신
  if (event.source !== window) {
    console.log('[Content Script] 다른 origin의 메시지 무시');
    return;
  }

  // 출결 데이터 저장 메시지인 경우
  if (event.data && event.data.type === 'SAVE_ATTENDANCE_DATA') {
    const exportData = event.data.payload;

    console.log('========================================');
    console.log('📩 페이지로부터 출결 데이터 수신');
    console.log('========================================');
    console.log('수신한 데이터:', exportData);

    // chrome.storage.local에 저장
    chrome.storage.local.set({ attendanceExportData: exportData }, () => {
      if (chrome.runtime.lastError) {
        console.error('❌ 저장 오류:', chrome.runtime.lastError);
        return;
      }

      console.log('✅ 💾 데이터가 chrome.storage.local에 저장되었습니다!');
      console.log('키: attendanceExportData');
      console.log('데이터 크기:', JSON.stringify(exportData).length, 'bytes');

      // 저장 확인
      chrome.storage.local.get(['attendanceExportData'], (result) => {
        console.log('🔍 저장 확인:', result);
        console.log('========================================\n');
      });

      // 저장 완료 메시지를 페이지로 전송
      window.postMessage({
        type: 'ATTENDANCE_DATA_SAVED',
        success: true
      }, '*');
    });
  }
});

// 메시지 리스너
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'fillAttendance') {
    const result = fillAttendanceData(request.data);
    sendResponse(result);
    return true;
  }

  if (request.action === 'saveAttendance') {
    const result = clickSaveButton();
    sendResponse(result);
    return true;
  }

  if (request.action === 'clickNoteRegisterButton') {
    clickNoteRegisterButton();
    sendResponse({ success: true, message: '비고등록 버튼을 클릭했습니다.' });
    return true;
  }

  if (request.action === 'printNoteData') {
    printNoteData();
    sendResponse({ success: true, message: '비고 데이터를 출력했습니다.' });
    return true;
  }

  if (request.action === 'checkDataMatching') {
    checkDataMatching();
    sendResponse({ success: true, message: '데이터 매칭을 확인했습니다.' });
    return true;
  }

  if (request.action === 'findDataSource') {
    findDataSource();
    sendResponse({ success: true, message: '데이터 소스를 탐색했습니다.' });
    return true;
  }

  if (request.action === 'adjustZoom') {
    const result = adjustWindowZoom(request.direction);
    sendResponse(result);
    return true;
  }

  if (request.action === 'prepareAttendance') {
    const result = prepareAttendance();
    sendResponse(result);
    return true;
  }

  if (request.action === 'analyzeStructure') {
    const result = analyzePageStructure();
    sendResponse(result);
    return true;
  }

  if (request.action === 'extractCalendarData') {
    const result = extractCalendarData();
    sendResponse(result);
    return true;
  }

  if (request.action === 'printStoredData') {
    printStoredData().then(result => {
      sendResponse(result);
    });
    return true; // 비동기 응답을 위해 true 반환
  }

  if (request.action === 'autoExtractData') {
    autoExtractCalendarData().then(result => {
      sendResponse(result);
    });
    return true; // 비동기 응답을 위해 true 반환
  }

  if (request.action === 'displayData') {
    displayDataInConsole(request.data);
    sendResponse({ success: true });
    return true;
  }

  if (request.action === 'activateFirstNoteInput') {
    const result = activateFirstNoteInputField();
    sendResponse(result);
    return true;
  }
});

/**
 * 출결 데이터 자동 입력 (팝업 열기까지만)
 */
function fillAttendanceData(data) {
  try {
    const { studentName, dayNumber, attendanceType, reasonType } = data;

    console.log(`===== 자동 입력 시작 =====`);
    console.log(`학생: ${studentName}, 날짜: ${dayNumber}일`);

    // 1. 학생 이름으로 행 찾기
    const studentRow = findStudentRow(studentName);
    if (!studentRow) {
      return {
        success: false,
        message: `학생 "${studentName}"을(를) 찾을 수 없습니다.`
      };
    }

    console.log('✓ 학생 행 찾음:', studentRow);

    // 2. 해당 날짜의 셀 찾기
    const dayCell = findDayCell(studentRow, dayNumber);
    if (!dayCell) {
      return {
        success: false,
        message: `날짜 ${dayNumber}일의 셀을 찾을 수 없습니다.`
      };
    }

    console.log('✓ 날짜 셀 찾음:', dayCell);
    console.log('셀 정보:', {
      tagName: dayCell.tagName,
      className: dayCell.className,
      textContent: dayCell.textContent,
      style: dayCell.getAttribute('style')
    });

    // 3. 클릭 가능한 요소 찾기 (셀 자체 또는 부모 요소)
    const clickableElement = findClickableElement(dayCell);
    console.log('클릭 가능한 요소:', clickableElement);

    // 시각적 확인용 하이라이트
    clickableElement.style.border = '3px solid red';
    clickableElement.style.boxShadow = '0 0 10px rgba(255, 0, 0, 0.5)';
    clickableElement.style.background = 'rgba(255, 0, 0, 0.1)';
    clickableElement.style.zIndex = '9999';
    setTimeout(() => {
      clickableElement.style.border = '';
      clickableElement.style.boxShadow = '';
      clickableElement.style.background = '';
      clickableElement.style.zIndex = '';
    }, 3000);

    // 4. 여러 방식으로 클릭 시도
    console.log('===== 클릭 시도 시작 =====');
    let clickSuccess = false;

    try {
      // 방법 1: 셀 자체 클릭
      console.log('방법 1: 셀 자체 클릭...');
      dayCell.click();

      // 방법 2: 클릭 가능한 요소 클릭
      console.log('방법 2: 클릭 가능한 요소 클릭...');
      clickableElement.click();

      // 방법 3: 내부의 cl-text 요소 클릭 (실제 클릭 영역일 수 있음)
      const innerText = clickableElement.querySelector('div.cl-text');
      if (innerText) {
        console.log('방법 3: 내부 cl-text 요소 클릭...');
        innerText.click();
      }

      // 방법 4: MouseEvent 발생 (더 정확한 좌표로)
      console.log('방법 4: MouseEvent 발생...');
      const rect = clickableElement.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      
      const events = ['mousedown', 'mouseup', 'click'];
      events.forEach(eventType => {
        const event = new MouseEvent(eventType, {
          view: window,
          bubbles: true,
          cancelable: true,
          clientX: centerX,
          clientY: centerY,
          button: 0
        });
        clickableElement.dispatchEvent(event);
      });

      // 방법 5: 포커스 후 클릭
      console.log('방법 5: 포커스 후 클릭...');
      if (clickableElement.focus) {
        clickableElement.focus();
      }
      clickableElement.click();

      clickSuccess = true;
      console.log('✓ 모든 클릭 시도 완료');

    } catch (clickError) {
      console.error('✗ 클릭 오류:', clickError);
    }

    console.log('===== 클릭 시도 종료 =====');

    // 5. 팝업이 열릴 때까지 대기 후 라디오 버튼 클릭
    if (clickSuccess && reasonType) {
      console.log('===== 팝업 라디오 버튼 클릭 대기 =====');
      setTimeout(() => {
        // 사용자가 선택한 사유의 라디오 버튼 클릭
        clickRadioButton(reasonType);
      }, 500); // 팝업이 열릴 때까지 500ms 대기
    }

    return {
      success: clickSuccess,
      message: `셀을 클릭했습니다.\n${reasonType ? '라디오 버튼을 자동으로 선택합니다.' : '라디오 버튼을 수동으로 선택해주세요.'}\n\n학생: ${studentName}\n날짜: ${dayNumber}일`
    };

  } catch (error) {
    console.error('출결 입력 오류:', error);
    return {
      success: false,
      message: '오류가 발생했습니다: ' + error.message
    };
  }
}

/**
 * 학생 이름으로 행 찾기
 * 구조: 성명 헤더 아래에 학생 이름들이 있음
 * <div class="cl-text cl-grid-cell-inherit" style="display: table-cell;">성명</div>
 * <div class="cl-text" style="display: table-cell; height: 100%; max-height: 35px; ...">강새롬</div>
 */
function findStudentRow(studentName) {
  console.log(`===== 학생 "${studentName}" 찾기 시작 =====`);

  // 방법 1: max-height: 35px 스타일을 가진 학생 이름 셀 찾기
  const studentCells = document.querySelectorAll('div.cl-text[style*="table-cell"][style*="max-height"]');
  console.log(`max-height 스타일을 가진 셀 ${studentCells.length}개 발견`);

  for (let cell of studentCells) {
    const text = cell.textContent.trim();
    console.log(`셀 내용: "${text}"`);

    if (text === studentName) {
      console.log(`✓ 학생 "${studentName}" 정확히 일치!`, cell);

      // 행 찾기
      const row = findRowFromCell(cell);
      if (row) {
        console.log(`✓ 학생 행 찾음:`, row);
        return row;
      }
    }
  }

  // 방법 2: 모든 div.cl-text에서 검색
  console.log('방법 2: 모든 cl-text 요소에서 검색...');
  const allTextDivs = document.querySelectorAll('div.cl-text');
  console.log(`총 ${allTextDivs.length}개의 cl-text 요소 발견`);

  for (let div of allTextDivs) {
    const text = div.textContent.trim();

    if (text === studentName) {
      console.log(`✓ 학생 "${studentName}" 발견!`, div);

      const row = findRowFromCell(div);
      if (row) {
        console.log(`✓ 학생 행 찾음:`, row);
        return row;
      }
    }
  }

  console.error(`✗ 학생 "${studentName}"을(를) 찾을 수 없습니다.`);
  console.log('발견된 학생 이름 목록:');

  // 디버깅: 발견된 모든 학생 이름 로그
  studentCells.forEach((cell, index) => {
    console.log(`  [${index}] ${cell.textContent.trim()}`);
  });

  return null;
}

/**
 * 클릭 가능한 요소 찾기
 * 빈 cl-text 셀 또는 부모 요소 중 클릭 가능한 요소 찾기
 */
function findClickableElement(cell) {
  console.log('클릭 가능한 요소 찾기 시작...');
  console.log('  셀 클래스:', cell.className);
  console.log('  셀 태그:', cell.tagName);

  // 셀 자체가 클릭 가능한지 확인
  const cellStyle = window.getComputedStyle(cell);
  const cellCursor = cellStyle.cursor;
  
  if (cellCursor === 'pointer' || cell.onclick) {
    console.log('  ✓ 셀 자체가 클릭 가능');
    return cell;
  }

  // 부모 요소들 중 클릭 가능한 요소 찾기
  let element = cell.parentElement;
  let depth = 0;
  const maxDepth = 5;

  while (element && depth < maxDepth) {
    const style = window.getComputedStyle(element);
    const cursor = style.cursor;
    const className = element.className || '';

    console.log(`  [depth ${depth}] tag: ${element.tagName}, class: ${className}, cursor: ${cursor}`);

    // cursor: pointer인 요소
    if (cursor === 'pointer') {
      console.log(`  ✓ cursor:pointer 발견 (depth ${depth})`);
      return element;
    }

    // onclick 속성이 있는 요소
    if (element.onclick || element.getAttribute('onclick')) {
      console.log(`  ✓ onclick 속성 발견 (depth ${depth})`);
      return element;
    }

    // 클릭 가능해 보이는 클래스
    if (className.includes('clickable') || className.includes('cell') || 
        className.includes('grid') || className.includes('inputbox') ||
        className.includes('control')) {
      console.log(`  ✓ 클릭 가능 클래스 발견 (depth ${depth}): ${className}`);
      return element;
    }

    element = element.parentElement;
    depth++;
  }

  console.log('  셀 자체 반환 (부모에서 찾지 못함)');
  return cell;
}


/**
 * 셀에서 행 요소 찾기
 */
function findRowFromCell(cell) {
  // 방법 1: tr 태그 찾기
  let row = cell.closest('tr');
  if (row) {
    console.log('tr 태그로 행 찾음');
    return row;
  }

  // 방법 2: display: table-row 스타일을 가진 부모 찾기
  let parent = cell.parentElement;
  let depth = 0;
  const maxDepth = 15;

  while (parent && depth < maxDepth) {
    const style = parent.getAttribute('style') || '';
    const classes = parent.getAttribute('class') || '';

    // 로그 출력
    console.log(`  [depth ${depth}] 태그: ${parent.tagName}, 클래스: ${classes}`);

    // 행으로 보이는 요소 확인
    if (
      style.includes('table-row') ||
      style.includes('display: table-row') ||
      classes.includes('cl-grid-row') ||
      classes.includes('grid-row') ||
      parent.tagName === 'TR'
    ) {
      console.log(`✓ 행 요소 찾음 (depth ${depth}):`, parent);
      return parent;
    }

    // grid-template-columns가 있는 부모 (그리드 행일 가능성)
    if (style.includes('grid-template-columns')) {
      console.log(`✓ 그리드 행 찾음 (depth ${depth}):`, parent);
      return parent;
    }

    parent = parent.parentElement;
    depth++;
  }

  // 방법 3: 셀의 직접 부모가 행일 가능성
  console.log('행을 찾지 못함. 셀의 부모 반환:', cell.parentElement);
  return cell.parentElement;
}

/**
 * 특정 날짜의 셀 찾기
 * 학생 이름과 날짜가 교차하는 빈 cl-text 셀 찾기
 * 구조:
 * - 학생 이름: <div class="cl-text" style="display: table-cell; height: 100%; max-height: 35px; width: 100%;">강새롬</div>
 * - 날짜 헤더: <div class="cl-text cl-grid-cell-inherit" style="display: table-cell;">1</div>
 * - 클릭할 셀: <div class="cl-text" style="display: table-cell; height: 100%; max-height: 35px; width: 100%;"></div> (빈 셀)
 */
function findDayCell(studentRow, dayNumber) {
  console.log(`===== 날짜 ${dayNumber}일의 셀 찾기 시작 =====`);

  // 학생 이름 추출
  const studentName = extractStudentName(studentRow);
  console.log(`학생 이름: "${studentName}"`);

  // 1. 학생 이름 셀 찾기
  // <div class="cl-text" style="display: table-cell; height: 100%; max-height: 35px; width: 100%;">강새롬</div>
  console.log(`\n단계 1: 학생 "${studentName}" 이름 셀 찾기...`);
  const studentNameCells = document.querySelectorAll('div.cl-text[style*="table-cell"][style*="max-height"]');
  console.log(`학생 이름 셀 ${studentNameCells.length}개 발견`);

  let studentNameCell = null;
  for (let i = 0; i < studentNameCells.length; i++) {
    const text = studentNameCells[i].textContent.trim();
    if (text === studentName) {
      studentNameCell = studentNameCells[i];
      console.log(`✓ 학생 "${studentName}" 이름 셀 찾음! 인덱스: ${i}`);
      break;
    }
  }

  if (!studentNameCell) {
    console.error(`✗ 학생 "${studentName}" 이름 셀을 찾을 수 없습니다.`);
    return null;
  }

  // 2. 날짜 헤더 찾기
  // <div class="cl-text cl-grid-cell-inherit" style="display: table-cell;">1</div>
  console.log(`\n단계 2: 헤더에서 날짜 ${dayNumber} 찾기...`);
  const headerCells = document.querySelectorAll('div.cl-text.cl-grid-cell-inherit[style*="table-cell"]');
  console.log(`헤더 셀 ${headerCells.length}개 발견`);

  let dateHeaderCell = null;
  for (let i = 0; i < headerCells.length; i++) {
    const text = headerCells[i].textContent.trim();
    if (text === dayNumber.toString()) {
      dateHeaderCell = headerCells[i];
      console.log(`✓ 날짜 ${dayNumber} 헤더 찾음! 인덱스: ${i}`);
      break;
    }
  }

  if (!dateHeaderCell) {
    console.error(`✗ 날짜 ${dayNumber} 헤더를 찾을 수 없습니다.`);
    return null;
  }

  // 3. 위치 기반으로 교차하는 빈 셀 찾기
  // <div class="cl-text" style="display: table-cell; height: 100%; max-height: 35px; width: 100%;"></div>
  console.log(`\n단계 3: 위치 기반으로 교차하는 빈 셀 찾기...`);
  const allTextCells = document.querySelectorAll('div.cl-text[style*="table-cell"][style*="max-height"]');
  console.log(`전체 cl-text 셀 ${allTextCells.length}개 검색 중...`);

  // 학생 이름 셀의 위치 확인
  const studentRect = studentNameCell.getBoundingClientRect();
  const studentTop = studentRect.top;
  const studentBottom = studentRect.bottom;
  const studentCenterY = (studentTop + studentBottom) / 2;

  // 날짜 헤더의 위치 확인
  const dateRect = dateHeaderCell.getBoundingClientRect();
  const dateLeft = dateRect.left;
  const dateRight = dateRect.right;
  const dateCenterX = (dateLeft + dateRight) / 2;

  console.log(`학생 이름 셀 위치: top=${studentTop}, bottom=${studentBottom}, centerY=${studentCenterY}`);
  console.log(`날짜 헤더 위치: left=${dateLeft}, right=${dateRight}, centerX=${dateCenterX}`);

  // 위치가 교차하는 빈 셀 찾기 (내용이 비어있고, 위치가 겹치는 셀)
  let bestMatch = null;
  let minDistance = Infinity;

  for (let cell of allTextCells) {
    const cellText = cell.textContent.trim();
    // 빈 셀이거나 내용이 없는 셀만 확인
    if (cellText && cellText !== studentName) {
      continue;
    }

    const cellRect = cell.getBoundingClientRect();
    const cellCenterX = (cellRect.left + cellRect.right) / 2;
    const cellCenterY = (cellRect.top + cellRect.bottom) / 2;

    // 세로 위치가 학생 이름과 겹치는지 확인 (약간의 여유를 둠)
    const verticalOverlap = 
      (cellRect.top <= studentBottom + 5 && cellRect.bottom >= studentTop - 5);
    
    // 가로 위치가 날짜 헤더와 겹치는지 확인 (약간의 여유를 둠)
    const horizontalOverlap = 
      (cellRect.left <= dateRight + 5 && cellRect.right >= dateLeft - 5);
    
    if (verticalOverlap && horizontalOverlap) {
      // 거리 계산 (중심점 간 거리)
      const distance = Math.sqrt(
        Math.pow(cellCenterX - dateCenterX, 2) + 
        Math.pow(cellCenterY - studentCenterY, 2)
      );
      
      if (distance < minDistance) {
        minDistance = distance;
        bestMatch = cell;
      }
    }
  }

  if (bestMatch) {
    console.log(`✓✓✓ 교차하는 빈 셀 찾음!`);
    console.log(`  셀 위치: top=${bestMatch.getBoundingClientRect().top}, left=${bestMatch.getBoundingClientRect().left}`);
    console.log(`  셀 내용: "${bestMatch.textContent.trim()}"`);
    console.log(`  셀 HTML: ${bestMatch.outerHTML.substring(0, 200)}`);
    return bestMatch;
  }

  console.error(`✗ 날짜 ${dayNumber}일의 셀을 찾을 수 없습니다.`);
  return null;
}

/**
 * 학생 행에서 학생 이름 추출
 */
function extractStudentName(studentRow) {
  // div.cl-text에서 학생 이름 찾기
  const textDivs = studentRow.querySelectorAll('div.cl-text');
  for (let div of textDivs) {
    const text = div.textContent.trim();
    // 한글 이름 패턴 (2-4글자)
    if (text.length >= 2 && text.length <= 4 && /^[가-힣]+$/.test(text)) {
      return text;
    }
  }

  // gridcell의 title에서 추출
  const gridCells = studentRow.querySelectorAll('div[role="gridcell"]');
  for (let cell of gridCells) {
    const title = cell.getAttribute('title') || '';
    // "2번 강서현" 패턴에서 이름 추출
    const match = title.match(/\d+번\s+([가-힣]+)/);
    if (match) {
      return match[1];
    }
  }

  return '';
}

/**
 * 헤더를 기반으로 날짜 셀 찾기
 */
function findDayCellByHeader(dayNumber, studentRowCells) {
  // 헤더 행 찾기 (성명이 있는 행)
  const allHeaders = document.querySelectorAll('div.cl-text');

  let nameHeaderIndex = -1;
  let dayHeaderIndex = -1;

  // 성명 헤더와 날짜 헤더 찾기
  for (let i = 0; i < allHeaders.length; i++) {
    const text = allHeaders[i].textContent.trim();

    if (text === '성명' || text === '이름') {
      nameHeaderIndex = i;
      console.log(`  성명 헤더 인덱스: ${i}`);
    }

    if (text === dayNumber.toString() || text === `${dayNumber}일` || text === `${dayNumber}`) {
      dayHeaderIndex = i;
      console.log(`  날짜 ${dayNumber} 헤더 인덱스: ${i}`);
    }
  }

  // 두 헤더를 모두 찾았으면 offset 계산
  if (nameHeaderIndex !== -1 && dayHeaderIndex !== -1) {
    const offset = dayHeaderIndex - nameHeaderIndex;
    console.log(`  헤더 offset: ${offset}`);

    if (offset >= 0 && offset < studentRowCells.length) {
      return studentRowCells[offset];
    }
  }

  return null;
}

/**
 * 라디오 버튼 찾기
 * 제공된 4개의 라디오 버튼 중에서 선택한 사유 코드에 해당하는 것을 찾음
 * 구조: <div class="cl-radiobutton-icon" data-role="radio" data-value="01" aria-label="질병♡">
 * - data-value="01": 질병♡
 * - data-value="02": 미인정♥
 * - data-value="03": 기타▲
 * - data-value="04": 출석인정△
 */
function findRadioButton(value) {
  console.log(`라디오 버튼 찾기: data-value="${value}"`);
  console.log(`4개의 라디오 버튼 중에서 찾습니다: 01(질병♡), 02(미인정♥), 03(기타▲), 04(출석인정△)`);
  
  // data-value 속성으로 라디오 버튼 찾기
  // 구조: <div class="cl-radiobutton-icon" data-ndid="..." tabindex="0" data-role="radio" data-value="01" aria-checked="false" aria-label="질병♡" role="radio">
  const radioButtons = document.querySelectorAll(
    `div.cl-radiobutton-icon[data-role="radio"][data-value="${value}"]`
  );

  if (radioButtons.length > 0) {
    const foundButton = radioButtons[0];
    const dataValue = foundButton.getAttribute('data-value');
    const ariaLabel = foundButton.getAttribute('aria-label');
    console.log(`✓ 라디오 버튼 찾음!`);
    console.log(`  data-value: "${dataValue}"`);
    console.log(`  aria-label: "${ariaLabel}"`);
    console.log(`  HTML 구조: ${foundButton.outerHTML.substring(0, 150)}`);
    return foundButton;
  }

  // 대안: 모든 라디오 버튼을 검색하여 data-value로 찾기
  console.log('대안 방법: 모든 라디오 버튼 검색...');
  const allRadios = document.querySelectorAll('div.cl-radiobutton-icon[data-role="radio"]');
  console.log(`전체 라디오 버튼 ${allRadios.length}개 발견`);
  
  // 4개의 라디오 버튼만 확인 (01, 02, 03, 04)
  const validValues = ['01', '02', '03', '04'];
  if (!validValues.includes(value)) {
    console.warn(`경고: "${value}"는 유효한 사유 코드가 아닙니다. (01, 02, 03, 04 중 하나여야 함)`);
  }
  
  for (let radio of allRadios) {
    const dataValue = radio.getAttribute('data-value');
    const ariaLabel = radio.getAttribute('aria-label');
    
    if (dataValue === value) {
      console.log(`✓ 대안 방법으로 라디오 버튼 찾음!`);
      console.log(`  data-value: "${dataValue}"`);
      console.log(`  aria-label: "${ariaLabel}"`);
      return radio;
    }
  }

  console.error(`✗ 라디오 버튼을 찾을 수 없습니다. (data-value="${value}")`);
  console.log('사용 가능한 라디오 버튼 목록:');
  const allRadiosForDebug = document.querySelectorAll('div.cl-radiobutton-icon[data-role="radio"]');
  allRadiosForDebug.forEach((radio, idx) => {
    const dataValue = radio.getAttribute('data-value');
    const ariaLabel = radio.getAttribute('aria-label');
    console.log(`  [${idx}] data-value: "${dataValue}", aria-label: "${ariaLabel}"`);
  });
  return null;
}

/**
 * 팝업에서 선택한 사유에 해당하는 라디오 버튼 클릭
 * @param {string} reasonType - 사용자가 선택한 사유 코드 (예: '01', '02', '03', '04', '11', '12' 등)
 *                              이 값은 popup에서 선택한 출결 유형과 사유에 따라 결정됨
 * @param {Function} callback - 클릭 완료 후 실행할 콜백 함수
 */
function clickRadioButton(reasonType, callback) {
  console.log(`===== 선택한 사유의 라디오 버튼 클릭 시작 =====`);
  console.log(`선택한 사유 코드: ${reasonType}`);
  console.log(`이 코드에 해당하는 라디오 버튼을 찾아 클릭합니다.`);

  // 여러 번 시도 (팝업이 늦게 열릴 수 있음)
  let attempts = 0;
  const maxAttempts = 10;
  const attemptInterval = 300; // 300ms마다 시도

  const tryClick = () => {
    attempts++;
    console.log(`시도 ${attempts}/${maxAttempts}...`);

    // 사용자가 선택한 사유 코드에 해당하는 라디오 버튼 찾기
    const radioButton = findRadioButton(reasonType);
    
    if (radioButton) {
      const dataValue = radioButton.getAttribute('data-value');
      const ariaLabel = radioButton.getAttribute('aria-label');
      console.log(`✓ 선택한 사유의 라디오 버튼 찾음!`, radioButton);
      console.log(`  data-value: ${dataValue}`);
      console.log(`  aria-label: ${ariaLabel}`);
      console.log(`  선택한 사유 코드 "${reasonType}"와 일치하는 라디오 버튼을 클릭합니다.`);
      
      // 시각적 확인용 하이라이트
      radioButton.style.border = '2px solid blue';
      radioButton.style.boxShadow = '0 0 10px rgba(0, 0, 255, 0.5)';
      setTimeout(() => {
        radioButton.style.border = '';
        radioButton.style.boxShadow = '';
      }, 2000);

      // 여러 방법으로 클릭 시도
      try {
        // 방법 1: 직접 클릭
        console.log('방법 1: 라디오 버튼 직접 클릭...');
        radioButton.click();

        // 방법 2: MouseEvent 발생
        console.log('방법 2: MouseEvent 발생...');
        const rect = radioButton.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        
        const events = ['mousedown', 'mouseup', 'click'];
        events.forEach(eventType => {
          const event = new MouseEvent(eventType, {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: centerX,
            clientY: centerY,
            button: 0
          });
          radioButton.dispatchEvent(event);
        });

        // 방법 3: 포커스 후 클릭
        console.log('방법 3: 포커스 후 클릭...');
        if (radioButton.focus) {
          radioButton.focus();
        }
        radioButton.click();

        // 방법 4: 부모 요소 클릭
        const parentItem = radioButton.closest('.cl-radiobutton-item');
        if (parentItem) {
          console.log('방법 4: 부모 요소 클릭...');
          parentItem.click();
        }

        console.log('✓ 라디오 버튼 클릭 완료!');
        
        // 클릭 완료 후 약간의 대기 시간을 두고 콜백 실행
        setTimeout(() => {
          if (callback) callback();
        }, 300);
        
        return true;
      } catch (error) {
        console.error('✗ 라디오 버튼 클릭 오류:', error);
        // 오류가 발생해도 콜백은 실행
        if (callback) {
          setTimeout(() => callback(), 300);
        }
        return false;
      }
    } else {
      if (attempts < maxAttempts) {
        console.log(`라디오 버튼을 찾지 못함. ${attemptInterval}ms 후 재시도...`);
        setTimeout(tryClick, attemptInterval);
      } else {
        console.error(`✗ 라디오 버튼을 찾을 수 없습니다. (사유 코드: ${reasonType})`);
        console.log('사용 가능한 라디오 버튼:');
        const allRadios = document.querySelectorAll('div.cl-radiobutton-icon[data-role="radio"]');
        allRadios.forEach((radio, idx) => {
          console.log(`  [${idx}] data-value: ${radio.getAttribute('data-value')}, aria-label: ${radio.getAttribute('aria-label')}`);
        });
        // 찾지 못해도 콜백은 실행
        if (callback) {
          setTimeout(() => callback(), 300);
        }
        return false;
      }
    }
  };

  // 첫 시도 시작
  tryClick();
}

/**
 * 출결 준비하기 (연속입력(결석) 클릭)
 * 준비하기 버튼을 눌렀을 때 실행됨
 */
function prepareAttendance() {
  try {
    console.log('===== 출결 준비하기 시작 =====');
    
    // "연속입력(결석)" 라디오 버튼 클릭
    clickContinuousInputRadio(() => {
      console.log('✓ 출결 준비 완료!');
    });

    return {
      success: true,
      message: '준비 완료! "연속입력(결석)"이 선택되었습니다.'
    };
  } catch (error) {
    console.error('출결 준비 오류:', error);
    return {
      success: false,
      message: '오류가 발생했습니다: ' + error.message
    };
  }
}

/**
 * "연속입력(결석)" 라디오 버튼 클릭
 * 팝업이 열린 후 가장 먼저 실행됨
 * @param {Function} callback - 클릭 완료 후 실행할 콜백 함수
 */
function clickContinuousInputRadio(callback) {
  console.log(`===== 연속입력(결석) 라디오 버튼 클릭 시작 =====`);
  
  // 여러 번 시도 (팝업이 늦게 열릴 수 있음)
  let attempts = 0;
  const maxAttempts = 10;
  const attemptInterval = 300; // 300ms마다 시도

  const tryClick = () => {
    attempts++;
    console.log(`연속입력(결석) 라디오 버튼 찾기 시도 ${attempts}/${maxAttempts}...`);

    // "연속입력(결석)" 텍스트를 가진 요소 찾기
    // 구조: <div class="cl-text" data-role="text" style="...">연속입력(결석)</div>
    const textElements = document.querySelectorAll('div.cl-text[data-role="text"]');
    let continuousInputElement = null;
    
    for (let element of textElements) {
      const text = element.textContent.trim();
      if (text === '연속입력(결석)') {
        continuousInputElement = element;
        console.log(`✓ "연속입력(결석)" 텍스트 요소 찾음!`);
        break;
      }
    }

    if (continuousInputElement) {
      // 부모 요소들 중 클릭 가능한 라디오 버튼 찾기
      let clickableElement = continuousInputElement;
      let depth = 0;
      const maxDepth = 5;

      while (clickableElement && depth < maxDepth) {
        // 라디오 버튼 관련 요소인지 확인
        const className = clickableElement.className || '';
        const role = clickableElement.getAttribute('role');
        const dataRole = clickableElement.getAttribute('data-role');
        
        if (className.includes('radiobutton') || role === 'radio' || dataRole === 'radio') {
          console.log(`✓ 클릭 가능한 라디오 버튼 요소 찾음 (depth ${depth})`);
          break;
        }

        // 부모 요소로 이동
        clickableElement = clickableElement.parentElement;
        depth++;
      }

      // 최종적으로 클릭할 요소 결정
      const targetElement = clickableElement || continuousInputElement;
      
      console.log(`클릭 대상 요소:`, targetElement);
      console.log(`  태그: ${targetElement.tagName}`);
      console.log(`  클래스: ${targetElement.className}`);
      
      // 시각적 확인용 하이라이트
      targetElement.style.border = '2px solid orange';
      targetElement.style.boxShadow = '0 0 10px rgba(255, 165, 0, 0.5)';
      setTimeout(() => {
        targetElement.style.border = '';
        targetElement.style.boxShadow = '';
      }, 2000);

      // 여러 방법으로 클릭 시도
      try {
        // 방법 1: 직접 클릭
        console.log('방법 1: 연속입력(결석) 라디오 버튼 직접 클릭...');
        targetElement.click();

        // 방법 2: 텍스트 요소 클릭
        console.log('방법 2: 텍스트 요소 클릭...');
        continuousInputElement.click();

        // 방법 3: MouseEvent 발생
        console.log('방법 3: MouseEvent 발생...');
        const rect = targetElement.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        
        const events = ['mousedown', 'mouseup', 'click'];
        events.forEach(eventType => {
          const event = new MouseEvent(eventType, {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: centerX,
            clientY: centerY,
            button: 0
          });
          targetElement.dispatchEvent(event);
        });

        // 방법 4: 부모 요소 클릭
        const parentItem = targetElement.closest('.cl-radiobutton-item');
        if (parentItem) {
          console.log('방법 4: 부모 요소 클릭...');
          parentItem.click();
        }

        console.log('✓ 연속입력(결석) 라디오 버튼 클릭 완료!');
        
        // 확인 버튼 클릭 시도
        clickConfirmButton(() => {
          // 확인 버튼 클릭 완료 후 콜백 실행
          if (callback) callback();
        });
        
        return true;
      } catch (error) {
        console.error('✗ 연속입력(결석) 라디오 버튼 클릭 오류:', error);
        // 오류가 발생해도 콜백은 실행
        if (callback) callback();
        return false;
      }
    } else {
      if (attempts < maxAttempts) {
        console.log(`연속입력(결석) 라디오 버튼을 찾지 못함. ${attemptInterval}ms 후 재시도...`);
        setTimeout(tryClick, attemptInterval);
      } else {
        console.error(`✗ 연속입력(결석) 라디오 버튼을 찾을 수 없습니다.`);
        console.log('사용 가능한 텍스트 요소:');
        const allTextElements = document.querySelectorAll('div.cl-text[data-role="text"]');
        allTextElements.forEach((element, idx) => {
          console.log(`  [${idx}] "${element.textContent.trim()}"`);
        });
        // 찾지 못해도 확인 버튼 클릭 시도 후 콜백 실행 (다음 단계로 진행)
        clickConfirmButton(() => {
          if (callback) {
            setTimeout(() => callback(), 300);
          }
        });
        return false;
      }
    }
  };

  // 첫 시도 시작
  tryClick();
}

/**
 * "비고등록" 버튼 찾기
 * 구조: <div class="cl-text" style="...">비고등록</div>
 */
function findNoteRegistrationButton() {
  // 방법 1: cl-text 클래스를 가진 요소 중 텍스트가 "비고등록"인 것 찾기
  const textElements = document.querySelectorAll('div.cl-text');
  for (let element of textElements) {
    const text = element.textContent.trim();
    if (text === '비고등록') {
      console.log('✓ 비고등록 버튼 찾음 (cl-text)');
      // 부모 요소 중 클릭 가능한 버튼 찾기
      let parent = element.closest('button, a, div[role="button"], div.cl-button');
      if (parent) {
        console.log('✓ 비고등록 버튼 찾음 (부모 버튼)');
        return parent;
      }
      return element;
    }
  }

  // 방법 2: button 요소 중 텍스트가 "비고등록"인 것 찾기
  const buttons = document.querySelectorAll('button');
  for (let btn of buttons) {
    const text = btn.textContent.trim();
    if (text === '비고등록') {
      console.log('✓ 비고등록 버튼 찾음 (button)');
      return btn;
    }
  }

  // 방법 3: aria-label이나 title로 찾기
  const byAriaLabel = document.querySelector('[aria-label="비고등록"], [title="비고등록"]');
  if (byAriaLabel) {
    console.log('✓ 비고등록 버튼 찾음 (aria-label/title)');
    return byAriaLabel;
  }

  console.log('✗ 비고등록 버튼을 찾을 수 없습니다.');
  return null;
}

/**
 * "비고등록" 버튼 클릭 후 데이터 자동 입력
 * 라디오 버튼 클릭 후 실행됨
 */
/**
 * "비고등록" 버튼 클릭 (단순히 버튼만 클릭)
 */
function clickNoteRegisterButton() {
  console.log('========================================');
  console.log('📌 비고등록 버튼 클릭 시작');
  console.log('========================================\n');

  // "비고등록" 텍스트를 가진 div 찾기
  const allTextDivs = document.querySelectorAll('div.cl-text');
  let noteRegisterButton = null;

  for (let div of allTextDivs) {
    if (div.textContent.trim() === '비고등록') {
      noteRegisterButton = div;
      console.log('✓ "비고등록" 텍스트 요소 찾음:', div);
      break;
    }
  }

  if (!noteRegisterButton) {
    console.error('✗ "비고등록" 버튼을 찾을 수 없습니다.');
    return;
  }

  // 부모 버튼 요소 찾기
  const parentButton = noteRegisterButton.closest('div.cl-button, button, a[role="button"]');

  if (parentButton) {
    console.log('✓ 부모 버튼 요소 찾음:', parentButton);

    // 시각적 하이라이트
    parentButton.style.border = '2px solid blue';
    parentButton.style.boxShadow = '0 0 10px rgba(0, 0, 255, 0.5)';
    setTimeout(() => {
      parentButton.style.border = '';
      parentButton.style.boxShadow = '';
    }, 2000);

    // 클릭
    parentButton.click();
    console.log('✅ 비고등록 버튼 클릭 완료!');
  } else {
    console.error('✗ 클릭 가능한 부모 요소를 찾을 수 없습니다.');
  }
}

/**
 * 첫 번째 비고 입력 필드에 포커스 설정 (재시도 메커니즘 포함)
 */
function focusFirstNoteInput(retryCount = 0) {
  console.log('========================================');
  console.log(`📍 첫 번째 비고 입력 필드에 포커스 설정 (시도 ${retryCount + 1}/3)`);
  console.log('========================================\n');

  // 비고 입력 그리드 찾기 (5개 열을 가진 그리드)
  const grids = document.querySelectorAll('div.cl-grid[role="grid"]');
  console.log(`📊 전체 그리드 수: ${grids.length}개`);

  let targetGrid = null;
  let firstDataRow = null;
  let gridIndex = -1;

  for (let i = 0; i < grids.length; i++) {
    const grid = grids[i];
    const rows = grid.querySelectorAll('div.cl-grid-row[role="row"]');

    // 헤더 행 건너뛰고 첫 번째 데이터 행부터 확인
    for (let j = 1; j < rows.length; j++) {
      const row = rows[j];
      const cellCount = row.querySelectorAll('div.cl-grid-cell[role="gridcell"]').length;
      console.log(`  그리드[${i}] 행[${j}]: ${cellCount}개 셀`);

      if (cellCount === 5) {
        targetGrid = grid;
        firstDataRow = row;
        gridIndex = i;
        console.log(`✓ 비고 입력 그리드 발견 (그리드 인덱스: ${i}, 5개 열)`);
        console.log(`✓ 첫 번째 데이터 행: aria-rowindex="${row.getAttribute('aria-rowindex')}"`);
        break;
      }
    }
    if (targetGrid) break;
  }

  if (!targetGrid || !firstDataRow) {
    console.error('✗ 비고 입력 그리드를 찾을 수 없습니다.');

    // 재시도 (최대 3번)
    if (retryCount < 2) {
      console.log(`⏳ 1초 후 재시도...`);
      setTimeout(() => focusFirstNoteInput(retryCount + 1), 1000);
    } else {
      console.error('❌ 최대 재시도 횟수 초과. 비고 입력 그리드를 찾을 수 없습니다.');
    }
    return;
  }

  // 첫 번째 행의 비고 입력 필드 찾기
  const cells = firstDataRow.querySelectorAll('div.cl-grid-cell[role="gridcell"]');
  console.log(`📋 셀 개수: ${cells.length}개`);

  let firstNoteCell = null;
  let noteCellIndex = -1;

  // 모든 셀을 검사해서 inputbox를 포함한 셀 찾기
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const hasInputBox = !!cell.querySelector('.cl-inputbox');
    const hasInput = !!cell.querySelector('input');
    const hasTextarea = !!cell.querySelector('textarea');

    console.log(`  셀[${i}]: inputbox=${hasInputBox}, input=${hasInput}, textarea=${hasTextarea}`);

    if (hasInputBox || hasInput || hasTextarea) {
      firstNoteCell = cell;
      noteCellIndex = i;
      console.log(`✓ 비고 입력 셀 발견 (셀 인덱스: ${i})`);
      break;
    }
  }

  if (!firstNoteCell) {
    console.error('✗ 첫 번째 비고 입력 셀을 찾을 수 없습니다.');

    // 재시도
    if (retryCount < 2) {
      console.log(`⏳ 1초 후 재시도...`);
      setTimeout(() => focusFirstNoteInput(retryCount + 1), 1000);
    }
    return;
  }

  // 입력 필드에 포커스 설정 (실제 클릭 이벤트 시뮬레이션)
  const inputBox = firstNoteCell.querySelector('.cl-inputbox');

  if (!inputBox) {
    console.error('✗ inputBox 요소를 찾을 수 없습니다.');

    // 재시도
    if (retryCount < 2) {
      console.log(`⏳ 1초 후 재시도...`);
      setTimeout(() => focusFirstNoteInput(retryCount + 1), 1000);
    }
    return;
  }

  console.log(`✅ inputBox 요소 찾음:`, inputBox);

  // 스크롤하여 보이도록
  firstNoteCell.scrollIntoView({ behavior: 'smooth', block: 'center' });
  console.log('📜 스크롤 완료');

  // 실제 클릭 이벤트 시뮬레이션
  setTimeout(() => {
    // 요소의 중심 좌표 계산
    const rect = inputBox.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;

    console.log(`🎯 클릭 좌표: x=${x.toFixed(2)}, y=${y.toFixed(2)}`);
    console.log(`📐 요소 위치: left=${rect.left.toFixed(2)}, top=${rect.top.toFixed(2)}, width=${rect.width.toFixed(2)}, height=${rect.height.toFixed(2)}`);

    // 완전한 마우스 이벤트 시퀀스 (mousedown → mouseup → click)
    const mousedownEvent = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: x,
      clientY: y,
      button: 0
    });
    inputBox.dispatchEvent(mousedownEvent);
    console.log('✓ mousedown 이벤트 발생');

    const mouseupEvent = new MouseEvent('mouseup', {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: x,
      clientY: y,
      button: 0
    });
    inputBox.dispatchEvent(mouseupEvent);
    console.log('✓ mouseup 이벤트 발생');

    const clickEvent = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: x,
      clientY: y,
      button: 0
    });
    inputBox.dispatchEvent(clickEvent);
    console.log('✓ click 이벤트 발생');

    console.log('✅ 첫 번째 비고 입력 필드 클릭 이벤트 발생 완료!');

    // 클릭 후 INPUT 요소가 생성되었는지 확인
    setTimeout(() => {
      const input = firstNoteCell.querySelector('input');
      if (input) {
        console.log('✅✅✅ INPUT 요소 생성 확인!');
        console.log('  📝 값:', input.value);
        console.log('  🎯 포커스 상태:', input === document.activeElement);
        console.log('  🏷️ 타입:', input.type);

        // 포커스가 없으면 강제로 설정
        if (input !== document.activeElement) {
          console.log('⚠️ 포커스 없음. 강제로 포커스 설정...');
          input.focus();
          setTimeout(() => {
            console.log('  🎯 포커스 재확인:', input === document.activeElement);
          }, 100);
        }

        // 시각적 하이라이트
        firstNoteCell.style.border = '3px solid green';
        firstNoteCell.style.boxShadow = '0 0 15px rgba(0, 255, 0, 0.8)';
        setTimeout(() => {
          firstNoteCell.style.border = '';
          firstNoteCell.style.boxShadow = '';
        }, 3000);
      } else {
        console.error('❌ INPUT 요소가 생성되지 않았습니다.');
        console.log('🔍 현재 activeElement:', document.activeElement);
        console.log('🔍 셀 내용:', firstNoteCell.innerHTML.substring(0, 200));

        // 재시도
        if (retryCount < 2) {
          console.log(`⏳ 1초 후 재시도...`);
          setTimeout(() => focusFirstNoteInput(retryCount + 1), 1000);
        }
      }
    }, 500);
  }, 500);
}

/**
 * 나이스 화면 축소 버튼을 여러 번 클릭
 * div.btn-pop-zm-out 버튼을 최소 비율(70%)까지 반복 클릭
 * @param {Function} callback - 완료 후 실행할 콜백 함수
 */
function clickZoomOutButtonMultipleTimes(callback) {
  console.log('========================================');
  console.log('🔍 나이스 화면 축소 버튼 자동 클릭 시작');
  console.log('========================================\n');

  let clickCount = 0;
  const maxClicks = 10; // 최대 10번 클릭
  const clickInterval = 500; // 각 클릭 사이 500ms 대기

  const tryClickZoomOut = () => {
    clickCount++;
    console.log(`[${clickCount}/${maxClicks}] 화면 축소 버튼 찾기 중...`);

    // 1. "출결비고입력" 제목이 있는 영역 찾기
    const titleElements = document.querySelectorAll('div.cl-text, h1, h2, h3');
    let popupContainer = null;

    for (let element of titleElements) {
      if (element.textContent.trim() === '출결비고입력') {
        console.log('  ✓ "출결비고입력" 제목 찾음');
        // 팝업의 최상위 컨테이너 찾기
        popupContainer = element.closest('div.cl-layout-content, div.cl-dialog-wrapper, div.cl-control');
        console.log(`    컨테이너: ${popupContainer ? popupContainer.className : 'null'}`);
        break;
      }
    }

    // 2. 화면 축소 버튼 찾기 (여러 방법 시도)
    let zoomOutBtn = null;
    let clickTarget = null;

    // 방법 1: 팝업 컨테이너 내에서 찾기
    if (popupContainer) {
      console.log('  📍 방법 1: 팝업 컨테이너 내에서 축소 버튼 찾기...');

      // btn-pop-zm-out 클래스를 가진 버튼
      const buttons = popupContainer.querySelectorAll('div[class*="btn-pop-zm-out"], div[class*="zm-out"]');
      console.log(`    후보 버튼 ${buttons.length}개 발견`);

      for (let btn of buttons) {
        const ariaLabel = btn.getAttribute('aria-label');
        const title = btn.getAttribute('title');
        const className = btn.className;

        console.log(`    버튼: aria-label="${ariaLabel}", title="${title}", class="${className}"`);

        if (className.includes('btn-pop-zm-out') || className.includes('zm-out')) {
          zoomOutBtn = btn;
          console.log(`    ✓ 축소 버튼 찾음!`);
          break;
        }
      }
    }

    // 방법 2: 전체 페이지에서 찾기
    if (!zoomOutBtn) {
      console.log('  📍 방법 2: 전체 페이지에서 축소 버튼 찾기...');
      const allButtons = document.querySelectorAll(
        'div.btn-pop-zm-out, ' +
        'div[class*="btn-pop-zm-out"], ' +
        'div.cl-button[aria-label="화면 축소"], ' +
        'div[class*="zm-out"]'
      );
      console.log(`    전체 버튼 ${allButtons.length}개 발견`);

      if (allButtons.length > 0) {
        zoomOutBtn = allButtons[0];
        console.log(`    ✓ 첫 번째 버튼 사용`);
      }
    }

    if (!zoomOutBtn) {
      console.log(`  ❌ 화면 축소 버튼을 찾을 수 없습니다.`);
      console.log(`  💡 팁: 콘솔에서 수동으로 버튼을 확인하세요:`);
      console.log(`      document.querySelectorAll('div[class*="zm-out"]')`);
      if (callback) callback();
      return;
    }

    // 3. 클릭 대상 결정 (a.cl-text-wrapper 또는 버튼 자체)
    const textWrapper = zoomOutBtn.querySelector('a.cl-text-wrapper');
    clickTarget = textWrapper || zoomOutBtn;

    console.log(`  ✓ 클릭 대상 결정:`);
    console.log(`    버튼: ${zoomOutBtn.className}`);
    console.log(`    클릭 타겟: ${clickTarget.tagName}.${clickTarget.className}`);

    // 4. 비활성화 확인
    const isDisabled = zoomOutBtn.classList.contains('zm-out-disabled') ||
                       zoomOutBtn.hasAttribute('disabled');
    const title = zoomOutBtn.getAttribute('title') || '';

    console.log(`    title: "${title}"`);
    console.log(`    비활성화: ${isDisabled}`);

    if (title.includes('최소')) {
      console.log('  ✅ 최소 비율 도달! 클릭 종료');

      // 확인 버튼 클릭 시도
      setTimeout(() => {
        clickConfirmButton(() => {
          console.log('\n========================================');
          console.log(`✅ 화면 축소 완료! (총 ${clickCount}번 클릭)`);
          console.log('========================================\n');
          if (callback) callback();
        });
      }, 300);
      return;
    }

    // 5. 버튼 클릭 (여러 방법 동시 시도)
    try {
      console.log('  📌 버튼 클릭 시도...');

      // 방법 1: a.cl-text-wrapper 클릭
      if (textWrapper) {
        console.log('    → a.cl-text-wrapper 클릭');
        textWrapper.click();

        const textWrapperEvent = new MouseEvent('click', {
          view: window,
          bubbles: true,
          cancelable: true,
          button: 0
        });
        textWrapper.dispatchEvent(textWrapperEvent);
      }

      // 방법 2: 버튼 자체 클릭
      console.log('    → 버튼 자체 클릭');
      zoomOutBtn.click();

      // 방법 3: MouseEvent 발생
      const rect = clickTarget.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      console.log(`    → MouseEvent (x=${Math.round(centerX)}, y=${Math.round(centerY)})`);

      const events = ['mousedown', 'mouseup', 'click'];
      events.forEach(eventType => {
        const event = new MouseEvent(eventType, {
          view: window,
          bubbles: true,
          cancelable: true,
          clientX: centerX,
          clientY: centerY,
          button: 0
        });
        clickTarget.dispatchEvent(event);
      });

      console.log('  ✅ 클릭 완료');

      // 확인 버튼이 나타났는지 확인
      setTimeout(() => {
        const confirmBtn = findConfirmButton();
        if (confirmBtn) {
          console.log('  📌 확인 버튼 발견! 클릭 중...');
          clickConfirmButton(() => {
            // 확인 버튼 클릭 후 다음 축소 시도
            if (clickCount < maxClicks) {
              setTimeout(tryClickZoomOut, clickInterval);
            } else {
              console.log('\n========================================');
              console.log(`✅ 최대 클릭 횟수 도달 (${maxClicks}번)`);
              console.log('========================================\n');
              if (callback) callback();
            }
          });
        } else {
          // 확인 버튼 없으면 바로 다음 클릭
          if (clickCount < maxClicks) {
            setTimeout(tryClickZoomOut, clickInterval);
          } else {
            console.log('\n========================================');
            console.log(`✅ 최대 클릭 횟수 도달 (${maxClicks}번)`);
            console.log('========================================\n');
            if (callback) callback();
          }
        }
      }, 200);

    } catch (error) {
      console.error('  ✗ 클릭 오류:', error);
      if (callback) callback();
    }
  };

  // 첫 클릭 시작
  setTimeout(tryClickZoomOut, 500);
}

/**
 * 비고 데이터 출력 (성명, 일자, 비고) - Tab 키 순회 방식
 * 첫 번째 셀에 커서를 넣고 Tab 키로 모든 행을 순회하면서 데이터 수집
 */
function printNoteData() {
  console.log('========================================');
  console.log('📋 비고 데이터 출력 시작 (Arrow Down 키 순회)');
  console.log('========================================\n');

  // 올바른 그리드 찾기 (5개 열을 가진 비고 입력 그리드)
  const grids = document.querySelectorAll('div.cl-grid[role="grid"]');
  let targetGrid = null;
  let firstDataRow = null;

  for (const grid of grids) {
    // 그리드 내 모든 행을 검사하여 5개 셀을 가진 첫 번째 행 찾기
    const rows = grid.querySelectorAll('div.cl-grid-row[role="row"]');
    for (const row of rows) {
      const cellCount = row.querySelectorAll('div.cl-grid-cell[role="gridcell"]').length;
      if (cellCount === 5) {
        targetGrid = grid;
        firstDataRow = row;
        const ariaIndex = row.getAttribute('aria-rowindex');
        console.log('✓ 비고 입력 그리드 발견 (5개 열)');
        console.log(`✓ 첫 번째 데이터 행: aria-rowindex="${ariaIndex}"`);
        break;
      }
    }
    if (targetGrid) break;
  }

  if (!targetGrid || !firstDataRow) {
    console.error('✗ 비고 입력 그리드 또는 데이터 행을 찾을 수 없습니다.');
    return;
  }

  const totalRows = parseInt(targetGrid.getAttribute('aria-rowcount')) || 0;
  console.log(`✓ 그리드 총 ${totalRows}개 행 (헤더 포함)\n`);

  // 첫 번째 행의 비고 셀 찾기
  const cells = firstDataRow.querySelectorAll('div.cl-grid-cell[role="gridcell"]');
  const firstNoteCell = Array.from(cells).find(cell => cell.querySelector('.cl-inputbox'));

  if (!firstNoteCell) {
    console.error('✗ 첫 번째 비고 셀을 찾을 수 없습니다.');
    return;
  }

  console.log('✓ 비고 셀 발견:', firstNoteCell);
  console.log(`  시작 행: aria-rowindex="${firstDataRow.getAttribute('aria-rowindex')}"\n`);

  // 첫 번째 비고 셀에 포커스 설정
  console.log('📍 첫 번째 비고 셀에 자동으로 포커스를 설정합니다...');

  // 셀을 화면에 보이도록 스크롤
  firstNoteCell.scrollIntoView({ behavior: 'instant', block: 'center' });

  // 강력한 포커스 및 클릭
  firstNoteCell.focus();

  // MouseEvent로 실제 클릭 시뮬레이션
  const clickEvent = new MouseEvent('click', {
    view: window,
    bubbles: true,
    cancelable: true
  });
  firstNoteCell.dispatchEvent(clickEvent);

  // 더블클릭도 시도 (편집 모드 진입)
  const dblclickEvent = new MouseEvent('dblclick', {
    view: window,
    bubbles: true,
    cancelable: true
  });
  firstNoteCell.dispatchEvent(dblclickEvent);

  console.log('✓ 포커스 설정 완료\n');

  // 수집된 데이터 저장
  const collectedData = [];
  const processedRows = new Set();
  let currentRowIndex = 0;
  const maxRows = totalRows - 1; // 헤더 제외

  // Arrow Down 키 이벤트 생성 함수
  const pressArrowDown = (element) => {
    const arrowEvent = new KeyboardEvent('keydown', {
      key: 'ArrowDown',
      code: 'ArrowDown',
      keyCode: 40,
      which: 40,
      bubbles: true,
      cancelable: true
    });
    element.dispatchEvent(arrowEvent);
  };

  // 현재 포커스된 행의 데이터 추출
  const extractCurrentRowData = () => {
    const focusedElement = document.activeElement;
    let currentRow = focusedElement.closest('div.cl-grid-row[role="row"]');

    if (!currentRow) {
      console.warn('⚠️ 현재 행을 찾을 수 없습니다.');
      return null;
    }

    const ariaRowIndex = currentRow.getAttribute('aria-rowindex');

    // 헤더 행 건너뛰기
    if (ariaRowIndex === '1') {
      return null;
    }

    const cells = currentRow.querySelectorAll('div.cl-grid-cell[role="gridcell"]');

    const nameCell = Array.from(cells).find(cell =>
      cell.getAttribute('data-cellindex') === '1'
    );

    const dateCell = Array.from(cells).find(cell =>
      cell.getAttribute('data-cellindex') === '2'
    );

    const noteCell = Array.from(cells).find(cell =>
      cell.querySelector('.cl-inputbox')
    );

    if (!nameCell || !dateCell || !noteCell) {
      return null;
    }

    const studentName = nameCell.textContent.trim();
    const dateText = dateCell.textContent.trim();

    const inputBox = noteCell.querySelector('div.cl-inputbox');
    let noteValue = '';
    if (inputBox) {
      const textDiv = inputBox.querySelector('div.cl-text');
      if (textDiv) {
        noteValue = textDiv.textContent.trim();
      }
    }

    const rowKey = `${studentName}_${dateText}`;

    return {
      ariaRowIndex,
      rowKey,
      data: {
        성명: studentName,
        일자: dateText,
        비고: noteValue
      }
    };
  };

  // Arrow Down으로 순회하며 데이터 수집
  let consecutiveNullCount = 0;
  const maxConsecutiveNulls = 5;

  const traverseWithArrowDown = () => {
    try {
      const focusedElement = document.activeElement;
      const isInGrid = targetGrid.contains(focusedElement);

      if (!isInGrid) {
        console.log('\n⚠️ 포커스가 그리드를 벗어났습니다. 순회를 종료합니다.');
        console.log('========================================');
        console.log(`✅ 비고 데이터 출력 완료! 총 ${collectedData.length}개 행`);
        console.log('========================================\n');
        return;
      }

      const rowData = extractCurrentRowData();

      if (rowData && !processedRows.has(rowData.rowKey)) {
        collectedData.push(rowData.data);
        processedRows.add(rowData.rowKey);
        console.log(`📋 [${collectedData.length}] 성명: "${rowData.data.성명}" | 일자: "${rowData.data.일자}" | 비고: "${rowData.data.비고}"`);
        consecutiveNullCount = 0;
      } else if (!rowData) {
        consecutiveNullCount++;
        if (consecutiveNullCount >= maxConsecutiveNulls) {
          console.log(`\n⚠️ 연속 ${maxConsecutiveNulls}번 데이터를 찾을 수 없어 순회를 종료합니다.`);
          console.log('========================================');
          console.log(`✅ 비고 데이터 출력 완료! 총 ${collectedData.length}개 행`);
          console.log('========================================\n');
          return;
        }
      }

      currentRowIndex++;

      if (currentRowIndex >= maxRows) {
        console.log('\n========================================');
        console.log(`✅ 비고 데이터 출력 완료! 총 ${collectedData.length}개 행`);
        console.log('========================================\n');
        return;
      }

      // Arrow Down 키를 눌러 다음 행으로 이동
      pressArrowDown(focusedElement);

      // 100ms 대기 후 다음 행 처리
      setTimeout(traverseWithArrowDown, 150);

    } catch (error) {
      console.error(`[행 ${currentRowIndex}] 처리 중 오류:`, error);
      currentRowIndex++;
      consecutiveNullCount++;

      if (consecutiveNullCount >= maxConsecutiveNulls || currentRowIndex >= maxRows) {
        console.log('\n========================================');
        console.log(`✅ 비고 데이터 출력 완료! 총 ${collectedData.length}개 행`);
        console.log('========================================\n');
      } else {
        setTimeout(traverseWithArrowDown, 150);
      }
    }
  };

  // 포커스 설정 후 대기 시간을 두고 순회 시작
  setTimeout(() => {
    const currentFocus = document.activeElement;
    console.log('현재 포커스된 요소:', currentFocus);
    console.log('그리드 내부인가?', targetGrid.contains(currentFocus));
    console.log('');
    traverseWithArrowDown();
  }, 300);
}

/**
 * 현재 보이는 행만 출력 (스크롤 컨테이너를 찾지 못한 경우)
 */
function printCurrentVisibleRows() {
  console.log('현재 보이는 행만 출력합니다...\n');

  const rows = document.querySelectorAll('div.cl-grid-row[role="row"]');

  if (rows.length === 0) {
    console.warn('⚠️ 그리드 행을 찾을 수 없습니다.');
    return;
  }

  console.log(`✓ 총 ${rows.length}개 행 발견\n`);

  let dataCount = 0;

  rows.forEach((row, rowIndex) => {
    try {
      // 헤더 행 건너뛰기
      const ariaRowIndex = row.getAttribute('aria-rowindex');
      if (ariaRowIndex === '1') {
        return;
      }

      // 각 셀 찾기
      const cells = row.querySelectorAll('div.cl-grid-cell[role="gridcell"]');

      if (cells.length < 5) {
        return;
      }

      // 학생 이름 추출
      const nameCell = Array.from(cells).find(cell =>
        cell.getAttribute('data-cellindex') === '1'
      );

      // 일자 추출
      const dateCell = Array.from(cells).find(cell =>
        cell.getAttribute('data-cellindex') === '2'
      );

      // 비고 셀
      const noteCell = Array.from(cells).find(cell =>
        cell.getAttribute('data-cellindex') === '4'
      );

      if (!nameCell || !dateCell || !noteCell) {
        return;
      }

      // 데이터 추출
      const studentName = nameCell.textContent.trim();
      const dateText = dateCell.textContent.trim();

      // 비고 값 추출
      const inputBox = noteCell.querySelector('div.cl-inputbox');
      let noteValue = '';
      if (inputBox) {
        const textDiv = inputBox.querySelector('div.cl-text');
        if (textDiv) {
          noteValue = textDiv.textContent.trim();
        }
      }

      // 출력
      console.log(`📋 [${dataCount + 1}] 성명: "${studentName}" | 일자: "${dateText}" | 비고: "${noteValue}"`);
      dataCount++;

    } catch (error) {
      console.error(`[행 ${rowIndex}] 처리 중 오류:`, error);
    }
  });

  console.log('\n========================================');
  console.log(`✅ 비고 데이터 출력 완료! 총 ${dataCount}개 행`);
  console.log('========================================\n');
}

/**
 * 데이터 소스 탐색 (전역 변수, 네트워크 요청 등)
 * 스크롤 없이 모든 데이터를 가져올 수 있는 방법 찾기
 */
function findDataSource() {
  console.log('========================================');
  console.log('🔍 데이터 소스 탐색 시작');
  console.log('========================================\n');

  // 1. 전역 변수 탐색
  console.log('📦 1. 전역 변수 탐색 중...\n');

  const keywords = ['grid', 'data', 'row', 'neis', 'atte', 'student', 'Data', 'Grid', 'store', 'Store'];
  const foundVars = [];

  keywords.forEach(keyword => {
    const matches = Object.keys(window).filter(k =>
      k.toLowerCase().includes(keyword.toLowerCase())
    );
    if (matches.length > 0) {
      foundVars.push({ keyword, matches });
    }
  });

  if (foundVars.length > 0) {
    console.log('✅ 관련 전역 변수 발견:');
    foundVars.forEach(({ keyword, matches }) => {
      console.log(`  키워드 "${keyword}":`, matches);
      // 실제 값 확인
      matches.forEach(varName => {
        try {
          const value = window[varName];
          if (value && typeof value === 'object') {
            console.log(`    → ${varName}:`, value);
            // 배열이나 객체면 내용 확인
            if (Array.isArray(value)) {
              console.log(`      (배열, 길이: ${value.length})`);
              if (value.length > 0) {
                console.log(`      첫 번째 항목:`, value[0]);
              }
            }
          }
        } catch (e) {
          // 접근 불가능한 변수는 무시
        }
      });
    });
  } else {
    console.log('❌ 관련 전역 변수를 찾지 못했습니다.');
  }

  // 2. DOM 요소의 데이터 속성 탐색
  console.log('\n📦 2. DOM 요소의 데이터 속성 탐색 중...\n');

  const gridElement = document.querySelector('div.cl-grid[role="grid"]');
  if (gridElement) {
    console.log('✅ 그리드 요소 발견:', gridElement);
    console.log('  속성:', {
      'aria-rowcount': gridElement.getAttribute('aria-rowcount'),
      'aria-colcount': gridElement.getAttribute('aria-colcount'),
      'data-ndid': gridElement.getAttribute('data-ndid'),
    });

    // 그리드 요소의 모든 속성 출력
    const attrs = Array.from(gridElement.attributes);
    console.log('  모든 속성:');
    attrs.forEach(attr => {
      console.log(`    ${attr.name} = ${attr.value}`);
    });

    // 그리드 요소의 __vue__ 또는 다른 프레임워크 데이터 확인
    const vueData = gridElement.__vue__ || gridElement.__vueParent || gridElement.__vue_app__;
    if (vueData) {
      console.log('  Vue 데이터 발견:', vueData);
    }

    // React Fiber 확인
    const reactKey = Object.keys(gridElement).find(k => k.startsWith('__react'));
    if (reactKey) {
      console.log(`  React 데이터 발견 (${reactKey}):`, gridElement[reactKey]);
    }

    // 기타 프레임워크 데이터
    Object.keys(gridElement).forEach(key => {
      if (key.startsWith('__') || key.includes('data') || key.includes('Data')) {
        console.log(`  ${key}:`, gridElement[key]);
      }
    });
  }

  // 3. 스크롤 컨테이너 정확히 찾기
  console.log('\n📦 3. 스크롤 컨테이너 탐색 중...\n');

  const scrollContainerSelectors = [
    'div.cl-scrollbar[data-ndid]',
    'div[data-role="scroll-container"]',
    'div.cl-grid-detail div[data-role="scroll-container"]',
    'div.cl-blank div.cl-scrollbar',
    'div[data-ndid][data-role="scroll-container"]'
  ];

  scrollContainerSelectors.forEach(selector => {
    const elements = document.querySelectorAll(selector);
    if (elements.length > 0) {
      console.log(`✅ "${selector}" 발견 (${elements.length}개):`);
      elements.forEach((el, idx) => {
        console.log(`  [${idx}]`, el);
        console.log(`    scrollHeight: ${el.scrollHeight}px, clientHeight: ${el.clientHeight}px`);
        console.log(`    scrollTop: ${el.scrollTop}px`);
        console.log(`    overflow: ${window.getComputedStyle(el).overflow}`);
        console.log(`    overflow-y: ${window.getComputedStyle(el).overflowY}`);
      });
    }
  });

  console.log('\n========================================');
  console.log('✅ 데이터 소스 탐색 완료! 콘솔 출력 확인');
  console.log('========================================\n');
}

/**
 * 비고등록 창 크기 조절
 * @param {string} direction - 'out': 줄이기, 'in': 키우기, 'reset': 원래 크기, 'auto': 자동 축소 (70%)
 */
let currentZoom = 1.0; // 현재 zoom 레벨

function adjustWindowZoom(direction) {
  console.log(`===== 창 크기 조절: ${direction} =====`);

  try {
    // cl-layout-content 요소 찾기
    const layoutContents = document.querySelectorAll('div.cl-layout-content');
    let targetElement = null;

    // 비고등록 팝업으로 보이는 요소 찾기
    // data-ndid="3yk" 또는 grid-template-columns가 있는 요소
    for (let element of layoutContents) {
      const dataNdid = element.getAttribute('data-ndid');
      const style = element.getAttribute('style') || '';

      // 비고등록 팝업 특징: grid-template-columns 또는 특정 data-ndid
      if (dataNdid === '3yk' || style.includes('grid-template-columns')) {
        targetElement = element;
        console.log(`✓ cl-layout-content 요소 찾음 (data-ndid="${dataNdid}")`);
        break;
      }
    }

    // 대안: 첫 번째 cl-layout-content 사용
    if (!targetElement && layoutContents.length > 0) {
      targetElement = layoutContents[0];
      console.log('✓ 첫 번째 cl-layout-content 요소 사용');
    }

    if (!targetElement) {
      console.error('✗ cl-layout-content 요소를 찾을 수 없습니다.');
      return {
        success: false,
        message: 'cl-layout-content 요소를 찾을 수 없습니다.'
      };
    }

    // 현재 zoom 값 읽기 (저장된 값이 있으면 사용)
    const currentZoomStr = targetElement.style.zoom;
    if (currentZoomStr) {
      currentZoom = parseFloat(currentZoomStr);
    }

    // 방향에 따라 zoom 조절
    if (direction === 'out') {
      // 줄이기: 0.1씩 감소 (최소 0.3)
      currentZoom = Math.max(0.3, currentZoom - 0.1);
    } else if (direction === 'in') {
      // 키우기: 0.1씩 증가 (최대 1.5)
      currentZoom = Math.min(1.5, currentZoom + 0.1);
    } else if (direction === 'reset') {
      // 원래 크기
      currentZoom = 1.0;
    } else if (direction === 'auto') {
      // 자동 축소: 50% (더 많이 축소)
      currentZoom = 0.5;
    }

    // zoom 적용
    targetElement.style.zoom = currentZoom.toFixed(1);

    console.log(`✓ 창 크기 조절 완료: ${Math.round(currentZoom * 100)}%`);
    console.log(`  대상 요소:`, targetElement);

    return {
      success: true,
      zoom: currentZoom,
      message: `창 크기: ${Math.round(currentZoom * 100)}%`
    };

  } catch (error) {
    console.error('✗ 창 크기 조절 오류:', error);
    return {
      success: false,
      message: '창 크기 조절 중 오류가 발생했습니다: ' + error.message
    };
  }
}

/**
 * 확인 버튼 찾기
 * 구조:
 * <div class="cl-dialog-wrapper">...</div>
 *   <div class="btn-secondary cl-control cl-button" role="button">...</div>
 *     <a class="cl-text-wrapper">...</a>
 *       <div class="cl-text">확인</div>
 */
function findConfirmButton() {
  // 방법 1: 다이얼로그 내부의 확인 버튼 찾기 (가장 정확)
  // cl-dialog-wrapper 내부의 btn-secondary.cl-button 중에서
  const dialogWrapper = document.querySelector('div.cl-dialog-wrapper');
  if (dialogWrapper) {
    const buttons = dialogWrapper.querySelectorAll('div.cl-button[role="button"], div.btn-secondary.cl-button');
    for (let btn of buttons) {
      const text = btn.textContent.trim();
      if (text === '확인') {
        console.log('✓ 확인 버튼 찾음 (다이얼로그 내부)');
        return btn;
      }
    }
    
    // 다이얼로그 내부의 cl-text 중에서 찾기
    const textElements = dialogWrapper.querySelectorAll('div.cl-text');
    for (let element of textElements) {
      const text = element.textContent.trim();
      if (text === '확인') {
        // 부모 요소 중 클릭 가능한 버튼 찾기
        let parent = element.parentElement;
        let depth = 0;
        while (parent && depth < 5) {
          if (parent.classList.contains('cl-button') || 
              parent.getAttribute('role') === 'button' ||
              parent.classList.contains('btn-secondary')) {
            console.log('✓ 확인 버튼 찾음 (다이얼로그 내부, 부모 요소)');
            return parent;
          }
          parent = parent.parentElement;
          depth++;
        }
        console.log('✓ 확인 버튼 찾음 (다이얼로그 내부, 텍스트 요소)');
        return element;
      }
    }
  }

  // 방법 2: btn-secondary.cl-button 중에서 찾기
  const secondaryButtons = document.querySelectorAll('div.btn-secondary.cl-button, div.cl-button.btn-secondary');
  for (let btn of secondaryButtons) {
    const text = btn.textContent.trim();
    if (text === '확인') {
      console.log('✓ 확인 버튼 찾음 (btn-secondary)');
      return btn;
    }
  }

  // 방법 3: cl-text 클래스를 가진 요소 중 텍스트가 "확인"인 것 찾기
  const textElements = document.querySelectorAll('div.cl-text');
  for (let element of textElements) {
    const text = element.textContent.trim();
    if (text === '확인') {
      // 부모 요소 중 클릭 가능한 버튼 찾기
      let parent = element.closest('div.cl-button, button, a[role="button"]');
      if (parent) {
        console.log('✓ 확인 버튼 찾음 (cl-text, 부모 버튼)');
        return parent;
      }
      console.log('✓ 확인 버튼 찾음 (cl-text)');
      return element;
    }
  }

  // 방법 4: button 요소 중 텍스트가 "확인"인 것 찾기
  const buttons = document.querySelectorAll('button');
  for (let btn of buttons) {
    const text = btn.textContent.trim();
    if (text === '확인') {
      console.log('✓ 확인 버튼 찾음 (button)');
      return btn;
    }
  }

  // 방법 5: aria-label이나 title로 찾기
  const byAriaLabel = document.querySelector('[aria-label="확인"], [title="확인"]');
  if (byAriaLabel) {
    console.log('✓ 확인 버튼 찾음 (aria-label/title)');
    return byAriaLabel;
  }

  console.log('✗ 확인 버튼을 찾을 수 없습니다.');
  return null;
}

/**
 * 확인 버튼 클릭
 * 팝업이 뜨면 클릭하고, 안 뜨면 그대로 진행
 * @param {Function} callback - 클릭 완료 후 실행할 콜백 함수
 */
function clickConfirmButton(callback) {
  console.log(`===== 확인 버튼 클릭 시작 =====`);
  
  // 여러 번 시도 (팝업이 늦게 뜰 수 있음)
  let attempts = 0;
  const maxAttempts = 5;
  const attemptInterval = 300; // 300ms마다 시도

  const tryClick = () => {
    attempts++;
    console.log(`확인 버튼 찾기 시도 ${attempts}/${maxAttempts}...`);

    const confirmButton = findConfirmButton();
    
    if (confirmButton) {
      console.log(`✓ 확인 버튼 찾음!`, confirmButton);
      console.log(`  태그: ${confirmButton.tagName}`);
      console.log(`  클래스: ${confirmButton.className}`);
      console.log(`  텍스트: "${confirmButton.textContent.trim()}"`);
      
      // 시각적 확인용 하이라이트
      confirmButton.style.border = '2px solid green';
      confirmButton.style.boxShadow = '0 0 10px rgba(0, 255, 0, 0.5)';
      setTimeout(() => {
        confirmButton.style.border = '';
        confirmButton.style.boxShadow = '';
      }, 2000);

      // 여러 방법으로 클릭 시도
      try {
        // 방법 1: 직접 클릭
        console.log('방법 1: 확인 버튼 직접 클릭...');
        confirmButton.click();

        // 방법 2: MouseEvent 발생
        console.log('방법 2: MouseEvent 발생...');
        const rect = confirmButton.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        
        const events = ['mousedown', 'mouseup', 'click'];
        events.forEach(eventType => {
          const event = new MouseEvent(eventType, {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: centerX,
            clientY: centerY,
            button: 0
          });
          confirmButton.dispatchEvent(event);
        });

        // 방법 3: 부모 요소 클릭
        const parentButton = confirmButton.closest('button, a, div[role="button"]');
        if (parentButton && parentButton !== confirmButton) {
          console.log('방법 3: 부모 버튼 요소 클릭...');
          parentButton.click();
        }

        console.log('✓ 확인 버튼 클릭 완료!');
        
        // 클릭 완료 후 0.5초(500ms) 대기하고 콜백 실행
        setTimeout(() => {
          if (callback) callback();
        }, 500);
        
        return true;
      } catch (error) {
        console.error('✗ 확인 버튼 클릭 오류:', error);
        // 오류가 발생해도 0.5초 후 콜백 실행
        if (callback) {
          setTimeout(() => callback(), 500);
        }
        return false;
      }
    } else {
      if (attempts < maxAttempts) {
        console.log(`확인 버튼을 찾지 못함. ${attemptInterval}ms 후 재시도...`);
        setTimeout(tryClick, attemptInterval);
      } else {
        console.log(`✗ 확인 버튼을 찾을 수 없습니다. 팝업이 안 뜬 것으로 판단하고 그대로 진행합니다.`);
        // 팝업이 안 뜬 경우 0.5초 후 그대로 진행
        if (callback) {
          setTimeout(() => callback(), 500);
        }
        return false;
      }
    }
  };

  // 첫 시도 시작
  tryClick();
}

/**
 * 저장 버튼 클릭
 */
function clickSaveButton() {
  try {
    // 저장 버튼 찾기
    const saveSelectors = [
      'button:contains("저장")',
      'a:contains("저장")',
      'div.cl-button:contains("저장")',
      '[title="저장"]',
      '[aria-label="저장"]'
    ];

    const buttons = document.querySelectorAll('button, a, div.cl-button');
    for (let btn of buttons) {
      const text = btn.textContent.trim();
      if (text.includes('저장') || text.includes('Save')) {
        btn.click();
        console.log('저장 버튼 클릭:', btn);
        return {
          success: true,
          message: '저장 버튼을 클릭했습니다.'
        };
      }
    }

    return {
      success: false,
      message: '저장 버튼을 찾을 수 없습니다.'
    };

  } catch (error) {
    console.error('저장 오류:', error);
    return {
      success: false,
      message: '저장 중 오류가 발생했습니다: ' + error.message
    };
  }
}

// 헬퍼 함수: contains 선택자 폴리필
function querySelectorContains(selector, text) {
  const elements = document.querySelectorAll(selector);
  return Array.from(elements).filter(el => el.textContent.includes(text));
}

/**
 * 캘린더 데이터 추출 및 콘솔 출력
 * HTML 구조:
 * <div class="calendar-day">
 *   <span class="day-number">10</span>
 *   <div class="special-status-names">
 *     <span class="status-name" style="color: rgb(59, 130, 246);">김규민 (감기)</span>
 *     <span class="status-name" style="color: rgb(239, 68, 68);">강서현 (A형독감)</span>
 *   </div>
 * </div>
 *
 * 색상 코드:
 * - 파란색 (rgb(59, 130, 246)): 병결
 * - 빨간색 (rgb(239, 68, 68)): 법정전염병
 * - 보라색 (rgb(139, 92, 246)): 체험학습
 */
function extractCalendarData() {
  try {
    console.log('========================================');
    console.log('📅 캘린더 데이터 추출 시작');
    console.log('========================================\n');

    // 캘린더 요소 찾기
    const calendarDays = document.querySelectorAll('.calendar-day');

    if (calendarDays.length === 0) {
      console.warn('⚠️ 캘린더를 찾을 수 없습니다.');
      return {
        success: false,
        message: '캘린더를 찾을 수 없습니다. 캘린더가 있는 페이지에서 실행해주세요.'
      };
    }

    console.log(`✓ ${calendarDays.length}개의 날짜 발견\n`);

    // 학생별 데이터 저장
    const studentData = {};

    // 각 날짜 순회
    calendarDays.forEach(dayElement => {
      // 날짜 번호 추출
      const dayNumberElement = dayElement.querySelector('.day-number');
      if (!dayNumberElement) return;

      const dayNumber = dayNumberElement.textContent.trim();

      // other-month 클래스가 있으면 건너뛰기 (다른 달의 날짜)
      if (dayElement.classList.contains('other-month')) return;

      // 상태 정보가 있는 요소 찾기
      const statusNamesContainer = dayElement.querySelector('.special-status-names');
      if (!statusNamesContainer) return;

      // 각 학생 정보 추출
      const statusNames = statusNamesContainer.querySelectorAll('.status-name');
      statusNames.forEach(statusElement => {
        const text = statusElement.textContent.trim();
        const color = statusElement.style.color;

        // 학생 이름과 사유 파싱
        // 형식: "김규민 (감기)" 또는 "강서현 (A형독감)" 또는 "강서현"
        const match = text.match(/^(.+?)\s*(?:\((.+?)\))?$/);
        if (!match) return;

        const studentName = match[1].trim();
        const reason = match[2] ? match[2].trim() : '';

        // 색상으로 상태 구분
        let statusType = '기타';
        if (color.includes('59, 130, 246')) {
          statusType = '병결';
        } else if (color.includes('239, 68, 68')) {
          statusType = '법정전염병';
        } else if (color.includes('139, 92, 246')) {
          statusType = '체험학습';
        }

        // 학생별 데이터 추가
        if (!studentData[studentName]) {
          studentData[studentName] = [];
        }

        studentData[studentName].push({
          날짜: dayNumber,
          상태: statusType,
          사유: reason || statusType
        });
      });
    });

    // 학생별로 정렬하여 출력
    console.log('========================================');
    console.log('👥 학생별 출결 데이터');
    console.log('========================================\n');

    const studentNames = Object.keys(studentData).sort();

    if (studentNames.length === 0) {
      console.log('ℹ️ 추출된 데이터가 없습니다.');
      return {
        success: true,
        message: '추출된 데이터가 없습니다.',
        data: {}
      };
    }

    studentNames.forEach(studentName => {
      const records = studentData[studentName];

      console.log(`\n📌 ${studentName} (총 ${records.length}건)`);
      console.log('─'.repeat(50));

      // 날짜순으로 정렬
      records.sort((a, b) => parseInt(a.날짜) - parseInt(b.날짜));

      records.forEach((record, index) => {
        const emoji = record.상태 === '병결' ? '💊' :
                      record.상태 === '법정전염병' ? '⚕️' :
                      record.상태 === '체험학습' ? '📚' : '📝';

        console.log(`  ${index + 1}. ${record.날짜}일 - ${emoji} ${record.상태} (${record.사유})`);
      });

      // 날짜 목록 (간단 버전)
      const dates = records.map(r => r.날짜 + '일').join(', ');
      console.log(`  📅 날짜: ${dates}`);
    });

    console.log('\n========================================');
    console.log('📊 전체 데이터 (JSON)');
    console.log('========================================\n');
    console.log(JSON.stringify(studentData, null, 2));

    console.log('\n========================================');
    console.log(`✅ 추출 완료! 총 ${studentNames.length}명의 학생, ${Object.values(studentData).flat().length}건의 기록`);
    console.log('========================================\n');

    return {
      success: true,
      message: `데이터 추출 완료! ${studentNames.length}명의 학생, ${Object.values(studentData).flat().length}건의 기록`,
      data: studentData
    };

  } catch (error) {
    console.error('❌ 데이터 추출 오류:', error);
    return {
      success: false,
      message: '데이터 추출 중 오류가 발생했습니다: ' + error.message
    };
  }
}

/**
 * 현재 페이지에서 자동으로 캘린더 데이터 추출
 * DOM에서 직접 데이터를 추출하여 chrome.storage에 저장
 */
function autoExtractCalendarData() {
  console.log('========================================');
  console.log('🔍 자동 데이터 추출 시작');
  console.log('========================================\n');

  return new Promise((resolve) => {
    try {
      // content.js의 extractCalendarData() 함수 직접 호출
      console.log('DOM에서 직접 캘린더 데이터 추출 중...');

      const result = extractCalendarData();

      if (result && result.success && result.data) {
        // 추출된 데이터를 chrome.storage에 저장
        const currentDate = new Date();
        const exportData = {
          year: currentDate.getFullYear(),
          month: currentDate.getMonth() + 1,
          timestamp: new Date().toISOString(),
          data: result.data
        };

        console.log('\n📦 chrome.storage.local에 저장 중...');
        console.log('저장할 데이터:', exportData);

        chrome.storage.local.set({ attendanceExportData: exportData }, () => {
          if (chrome.runtime.lastError) {
            console.error('❌ 저장 실패:', chrome.runtime.lastError);
            resolve({
              success: false,
              message: '저장 실패: ' + chrome.runtime.lastError.message
            });
            return;
          }

          console.log('✅ 데이터가 chrome.storage.local에 저장되었습니다!');
          console.log('키: attendanceExportData');

          // 저장 확인
          chrome.storage.local.get(['attendanceExportData'], (verifyResult) => {
            console.log('\n🔍 저장 확인:', verifyResult);

            if (verifyResult.attendanceExportData) {
              console.log('✅ 저장 성공 확인!');
              console.log('저장된 학생 수:', Object.keys(verifyResult.attendanceExportData.data).length);
              console.log('\n💡 이제 다른 Chrome 페이지에서 "📤 데이터 출력" 버튼을 눌러 확인할 수 있습니다.\n');

              resolve({
                success: true,
                message: result.message + '\n\n✅ 데이터가 저장되었습니다. 다른 창에서도 확인 가능합니다.'
              });
            } else {
              console.error('❌ 저장 확인 실패: 데이터가 없습니다.');
              resolve({
                success: false,
                message: '저장 확인 실패'
              });
            }
          });
        });
      } else {
        console.log('⚠️ 추출 결과:', result);
        resolve(result || {
          success: false,
          message: '데이터 추출 실패'
        });
      }

    } catch (error) {
      console.error('❌ 자동 추출 오류:', error);
      resolve({
        success: false,
        message: '자동 추출 중 오류가 발생했습니다: ' + error.message
      });
    }
  });
}

/**
 * 전달받은 데이터를 콘솔에 출력 (모든 페이지에서 작동)
 */
function displayDataInConsole(exportData) {
  console.log('========================================');
  console.log('📤 저장된 출결 데이터');
  console.log('========================================\n');

  if (!exportData) {
    console.log('⚠️ 저장된 데이터가 없습니다.');
    return;
  }

  const { year, month, timestamp, data } = exportData;
  const savedDate = new Date(timestamp);

  console.log('========================================');
  console.log(`📅 ${year}년 ${month}월 출결 데이터`);
  console.log(`⏰ 저장 시간: ${savedDate.toLocaleString('ko-KR')}`);
  console.log('========================================\n');

  console.log('========================================');
  console.log('👥 학생별 출결 데이터');
  console.log('========================================\n');

  // 학생 이름 목록
  const studentNames = Object.keys(data);

  if (studentNames.length === 0) {
    console.log('ℹ️ 데이터가 비어있습니다.');
    return;
  }

  // 학생별로 출력
  studentNames.forEach(studentName => {
    const records = data[studentName];

    console.log(`\n📌 ${studentName} (총 ${records.length}건)`);
    console.log('─'.repeat(50));

    records.forEach((record, index) => {
      const emoji = record.상태 === '병결' ? '💊' :
                    record.상태 === '법정감염병' ? '⚕️' :
                    record.상태 === '체험학습' ? '📚' : '📝';

      console.log(`  ${index + 1}. ${record.날짜} - ${emoji} ${record.상태} (${record.사유})`);
    });

    // 날짜 목록 (간단 버전)
    const dates = records.map(r => r.날짜).join(', ');
    console.log(`  📅 날짜: ${dates}`);
  });

  console.log('\n========================================');
  console.log('📊 전체 데이터 (딕셔너리/JSON)');
  console.log('========================================\n');
  console.log(data);
  console.log('\n// JSON 형식:');
  console.log(JSON.stringify(data, null, 2));

  console.log('\n========================================');
  console.log(`✅ 출력 완료! 총 ${studentNames.length}명의 학생, ${Object.values(data).reduce((sum, records) => sum + records.length, 0)}건의 기록`);
  console.log('========================================\n');
}

/**
 * chrome.storage에 저장된 출결 데이터 출력
 */
function printStoredData() {
  console.log('========================================');
  console.log('📤 저장된 출결 데이터 불러오기 시작');
  console.log('========================================\n');

  return new Promise((resolve) => {
    try {
      // chrome.storage.local의 모든 키 확인
      chrome.storage.local.get(null, (allData) => {
        console.log('🔍 chrome.storage.local의 모든 데이터:', allData);
        console.log('저장된 키 목록:', Object.keys(allData));
      });

      // chrome.storage.local에서 데이터 읽기
      chrome.storage.local.get(['attendanceExportData'], (result) => {
        if (chrome.runtime.lastError) {
          console.error('❌ 데이터 읽기 오류:', chrome.runtime.lastError);
          resolve({
            success: false,
            message: '데이터 읽기 오류: ' + chrome.runtime.lastError.message
          });
          return;
        }

        console.log('🔍 읽어온 result:', result);

        const exportData = result.attendanceExportData;

        if (!exportData) {
          console.log('⚠️ 저장된 데이터가 없습니다.');
          console.log('   먼저 출석 관리 페이지에서 "📥 데이터 추출 (콘솔)" 버튼을 눌러 데이터를 추출하세요.\n');
          resolve({
            success: false,
            message: '저장된 데이터가 없습니다.'
          });
          return;
        }

        const { year, month, timestamp, data } = exportData;
        const savedDate = new Date(timestamp);

        console.log('========================================');
        console.log(`📅 ${year}년 ${month}월 출결 데이터`);
        console.log(`⏰ 저장 시간: ${savedDate.toLocaleString('ko-KR')}`);
        console.log('========================================\n');

        console.log('========================================');
        console.log('👥 학생별 출결 데이터');
        console.log('========================================\n');

        // 학생 이름 목록
        const studentNames = Object.keys(data);

        if (studentNames.length === 0) {
          console.log('ℹ️ 데이터가 비어있습니다.');
          resolve({
            success: true,
            message: '데이터가 비어있습니다.'
          });
          return;
        }

        // 학생별로 출력
        studentNames.forEach(studentName => {
          const records = data[studentName];

          console.log(`\n📌 ${studentName} (총 ${records.length}건)`);
          console.log('─'.repeat(50));

          records.forEach((record, index) => {
            const emoji = record.상태 === '병결' ? '💊' :
                          record.상태 === '법정감염병' ? '⚕️' :
                          record.상태 === '체험학습' ? '📚' : '📝';

            console.log(`  ${index + 1}. ${record.날짜} - ${emoji} ${record.상태} (${record.사유})`);
          });

          // 날짜 목록 (간단 버전)
          const dates = records.map(r => r.날짜).join(', ');
          console.log(`  📅 날짜: ${dates}`);
        });

        console.log('\n========================================');
        console.log('📊 전체 데이터 (딕셔너리/JSON)');
        console.log('========================================\n');
        console.log(data);
        console.log('\n// JSON 형식:');
        console.log(JSON.stringify(data, null, 2));

        console.log('\n========================================');
        console.log(`✅ 출력 완료! 총 ${studentNames.length}명의 학생, ${Object.values(data).reduce((sum, records) => sum + records.length, 0)}건의 기록`);
        console.log('========================================\n');

        resolve({
          success: true,
          message: `총 ${studentNames.length}명의 학생, ${Object.values(data).reduce((sum, records) => sum + records.length, 0)}건의 기록`
        });
      });

    } catch (error) {
      console.error('❌ 데이터 출력 오류:', error);
      resolve({
        success: false,
        message: '데이터 출력 중 오류가 발생했습니다: ' + error.message
      });
    }
  });
}

/**
 * 페이지 구조 분석 및 콘솔 출력
 */
function analyzePageStructure() {
  console.log('========================================');
  console.log('📊 나이스 페이지 구조 분석 시작');
  console.log('========================================\n');

  try {
    // 1. 성명 헤더 찾기
    console.log('1️⃣ 성명 헤더 찾기');
    console.log('----------------------------------------');
    const nameHeaders = document.querySelectorAll('div.cl-text.cl-grid-cell-inherit[style*="table-cell"]');
    let nameHeaderIndex = -1;
    for (let i = 0; i < nameHeaders.length; i++) {
      const text = nameHeaders[i].textContent.trim();
      console.log(`  [${i}] "${text}"`);
      if (text === '성명') {
        nameHeaderIndex = i;
        console.log(`  ✓ 성명 헤더 발견! 인덱스: ${i}`);
        console.log('  HTML:', nameHeaders[i].outerHTML.substring(0, 200));
      }
    }
    console.log('');

    // 2. 학생 이름 셀 찾기
    console.log('2️⃣ 학생 이름 셀 찾기');
    console.log('----------------------------------------');
    const studentNameCells = document.querySelectorAll('div.cl-text[style*="table-cell"][style*="max-height"]');
    console.log(`  총 ${studentNameCells.length}개의 학생 이름 셀 발견\n`);
    
    const studentNames = [];
    for (let i = 0; i < Math.min(studentNameCells.length, 10); i++) {
      const text = studentNameCells[i].textContent.trim();
      if (text && /^[가-힣]{2,4}$/.test(text)) {
        studentNames.push(text);
        console.log(`  [${i}] "${text}"`);
        console.log(`      클래스: ${studentNameCells[i].className}`);
        console.log(`      스타일: ${studentNameCells[i].getAttribute('style')?.substring(0, 100)}`);
        
        // 행 찾기
        const row = findRowFromCell(studentNameCells[i]);
        if (row) {
          console.log(`      행 태그: ${row.tagName}, 클래스: ${row.className}`);
        }
        console.log('');
      }
    }
    console.log(`  발견된 학생 이름: ${studentNames.join(', ')}\n`);

    // 3. 날짜 헤더 찾기
    console.log('3️⃣ 날짜 헤더 찾기');
    console.log('----------------------------------------');
    const dateHeaders = [];
    for (let i = 0; i < nameHeaders.length; i++) {
      const text = nameHeaders[i].textContent.trim();
      const num = parseInt(text);
      if (!isNaN(num) && num >= 1 && num <= 31) {
        dateHeaders.push({ index: i, day: num, element: nameHeaders[i] });
      }
    }
    console.log(`  총 ${dateHeaders.length}개의 날짜 헤더 발견\n`);
    dateHeaders.slice(0, 10).forEach(({ index, day, element }) => {
      console.log(`  [${index}] 날짜 ${day}`);
      console.log(`      HTML: ${element.outerHTML.substring(0, 150)}`);
    });
    if (dateHeaders.length > 10) {
      console.log(`  ... 외 ${dateHeaders.length - 10}개 더 있음`);
    }
    console.log('');

    // 4. 클릭 가능한 셀 찾기 (cl-control cl-inputbox)
    console.log('4️⃣ 클릭 가능한 셀 (cl-control cl-inputbox) 찾기');
    console.log('----------------------------------------');
    const inputCells = document.querySelectorAll('div.cl-control.cl-inputbox.cl-grid-ctrl-inherit');
    console.log(`  총 ${inputCells.length}개의 input 셀 발견\n`);
    
    if (inputCells.length > 0) {
      const sampleCell = inputCells[0];
      console.log('  샘플 셀 정보:');
      console.log(`    클래스: ${sampleCell.className}`);
      console.log(`    스타일: ${sampleCell.getAttribute('style')?.substring(0, 200)}`);
      console.log(`    내부 HTML: ${sampleCell.innerHTML.substring(0, 200)}`);
      console.log('');
      
      // 첫 번째 학생 행에서 셀 찾기
      if (studentNameCells.length > 0) {
        const firstStudentRow = findRowFromCell(studentNameCells[0]);
        if (firstStudentRow) {
          const rowInputCells = firstStudentRow.querySelectorAll('div.cl-control.cl-inputbox.cl-grid-ctrl-inherit');
          console.log(`  첫 번째 학생 행에서 ${rowInputCells.length}개의 input 셀 발견`);
          if (rowInputCells.length > 0) {
            console.log(`    첫 번째 셀: ${rowInputCells[0].outerHTML.substring(0, 200)}`);
          }
        }
      }
    }
    console.log('');

    // 5. 그리드 구조 분석
    console.log('5️⃣ 그리드 구조 분석');
    console.log('----------------------------------------');
    const gridCells = document.querySelectorAll('div[role="gridcell"]');
    console.log(`  총 ${gridCells.length}개의 gridcell 발견`);
    
    if (gridCells.length > 0) {
      const sampleGridCell = gridCells[0];
      console.log('  샘플 gridcell:');
      console.log(`    title: "${sampleGridCell.getAttribute('title')}"`);
      console.log(`    aria-label: "${sampleGridCell.getAttribute('aria-label')}"`);
      console.log(`    클래스: ${sampleGridCell.className}`);
      console.log('');
      
      // 학생 이름이 포함된 gridcell 찾기
      if (studentNames.length > 0) {
        const firstStudentName = studentNames[0];
        const studentGridCells = Array.from(gridCells).filter(cell => {
          const title = cell.getAttribute('title') || '';
          return title.includes(firstStudentName);
        });
        console.log(`  "${firstStudentName}" 학생의 gridcell: ${studentGridCells.length}개`);
        if (studentGridCells.length > 0) {
          console.log(`    첫 번째 셀 title: "${studentGridCells[0].getAttribute('title')}"`);
          console.log(`    첫 번째 셀 aria-label: "${studentGridCells[0].getAttribute('aria-label')}"`);
        }
      }
    }
    console.log('');

    // 6. 행 구조 분석
    console.log('6️⃣ 행 구조 분석');
    console.log('----------------------------------------');
    if (studentNameCells.length > 0) {
      const firstStudentCell = studentNameCells[0];
      const firstRow = findRowFromCell(firstStudentCell);
      if (firstRow) {
        console.log('  첫 번째 학생 행 정보:');
        console.log(`    태그: ${firstRow.tagName}`);
        console.log(`    클래스: ${firstRow.className}`);
        console.log(`    스타일: ${firstRow.getAttribute('style')?.substring(0, 150)}`);
        
        const rowChildren = Array.from(firstRow.children);
        console.log(`    자식 요소 수: ${rowChildren.length}`);
        rowChildren.slice(0, 5).forEach((child, idx) => {
          console.log(`      [${idx}] ${child.tagName}.${child.className}`);
        });
      }
    }
    console.log('');

    // 7. 위치 기반 분석
    console.log('7️⃣ 위치 기반 분석');
    console.log('----------------------------------------');
    if (studentNameCells.length > 0 && dateHeaders.length > 0) {
      const firstStudentCell = studentNameCells[0];
      const firstDateHeader = dateHeaders[0].element;
      
      const studentRect = firstStudentCell.getBoundingClientRect();
      const dateRect = firstDateHeader.getBoundingClientRect();
      
      console.log('  첫 번째 학생 이름 셀 위치:');
      console.log(`    top: ${studentRect.top}, left: ${studentRect.left}`);
      console.log(`    width: ${studentRect.width}, height: ${studentRect.height}`);
      console.log('');
      console.log('  첫 번째 날짜 헤더 위치:');
      console.log(`    top: ${dateRect.top}, left: ${dateRect.left}`);
      console.log(`    width: ${dateRect.width}, height: ${dateRect.height}`);
      console.log('');
      
      // 교차하는 셀 찾기
      const intersectingCells = Array.from(inputCells).filter(cell => {
        const cellRect = cell.getBoundingClientRect();
        const verticalOverlap = cellRect.top <= studentRect.bottom && cellRect.bottom >= studentRect.top;
        const horizontalOverlap = cellRect.left <= dateRect.right && cellRect.right >= dateRect.left;
        return verticalOverlap && horizontalOverlap;
      });
      console.log(`  위치가 교차하는 input 셀: ${intersectingCells.length}개`);
      if (intersectingCells.length > 0) {
        console.log(`    첫 번째 셀: ${intersectingCells[0].outerHTML.substring(0, 200)}`);
      }
    }
    console.log('');

    console.log('========================================');
    console.log('✅ 구조 분석 완료!');
    console.log('========================================');
    console.log('\n💡 팁: 콘솔에서 위 정보를 확인하세요.');
    console.log('   학생 이름과 날짜를 입력하고 "팝업 열기" 버튼을 클릭하면');
    console.log('   해당 셀을 찾아 클릭합니다.\n');

    return {
      success: true,
      message: '구조 분석이 완료되었습니다. 콘솔을 확인하세요.',
      data: {
        nameHeaderIndex,
        studentCount: studentNames.length,
        dateCount: dateHeaders.length,
        inputCellCount: inputCells.length,
        gridCellCount: gridCells.length
      }
    };

  } catch (error) {
    console.error('구조 분석 오류:', error);
    return {
      success: false,
      message: '구조 분석 중 오류가 발생했습니다: ' + error.message
    };
  }
}

// ========================================
// 🔍 데이터 매칭 디버깅 함수들
// ========================================

/**
 * 날짜 텍스트에서 일자 번호를 추출합니다
 * @param {string} dateText - 날짜 텍스트 (예: "2025.12.05.")
 * @returns {string|null} - 일자 번호 (예: "5")
 */
function extractDayNumber(dateText) {
  // "2025.12.05." 형식에서 마지막 마침표 제거 후 분리
  const trimmed = dateText.trim().replace(/\.$/, '');
  const parts = trimmed.split('.');

  // parts[0] = 년도, parts[1] = 월, parts[2] = 일
  if (parts.length >= 3) {
    const dayStr = parts[2]; // "05" 또는 "5"
    const day = parseInt(dayStr, 10).toString(); // "05" → 5 → "5"
    console.log(`  📅 날짜 추출: "${dateText}" → parts=[${parts.join(', ')}] → day="${day}"`);
    return day;
  }

  console.log(`  ⚠️  날짜 추출 실패: "${dateText}"`);
  return null;
}

/**
 * 비고 셀에 값을 입력합니다
 * @param {HTMLElement} noteCell - 비고 셀 요소
 * @param {string} value - 입력할 값
 * @returns {boolean} - 성공 여부
 */
function fillNoteCell(noteCell, value) {
  try {
    console.log(`  📝 셀 입력 시도: "${value}"`);

    // 셀이 보이도록 스크롤
    noteCell.scrollIntoView({ behavior: 'instant', block: 'center' });

    // 셀 포커스
    noteCell.focus();
    noteCell.click();

    // 더블클릭으로 편집 모드 활성화
    const dblclickEvent = new MouseEvent('dblclick', {
      view: window,
      bubbles: true,
      cancelable: true
    });
    noteCell.dispatchEvent(dblclickEvent);

    // 짧은 지연 후 입력
    setTimeout(() => {
      const inputBox = noteCell.querySelector('div.cl-inputbox');
      if (!inputBox) {
        console.log('  ❌ inputbox를 찾을 수 없습니다');
        return false;
      }

      let textDiv = inputBox.querySelector('div.cl-text');
      if (!textDiv) {
        console.log('  ❌ text div를 찾을 수 없습니다');
        return false;
      }

      // 텍스트 입력
      textDiv.textContent = value;

      // input 이벤트 발생
      const inputEvent = new Event('input', { bubbles: true });
      textDiv.dispatchEvent(inputEvent);

      console.log(`  ✅ 셀 입력 성공: "${value}"`);
    }, 100);

    return true;
  } catch (error) {
    console.error(`  ❌ 셀 입력 오류:`, error);
    return false;
  }
}

/**
 * Chrome Storage 데이터와 NEIS 테이블 데이터를 비교하여 매칭 여부를 확인합니다
 * (Arrow Down 키로 순회하며 비교)
 */
// 알고리즘 실행 플래그 (한 번만 실행되도록 보장)
let isCheckDataMatchingRunning = false;

function checkDataMatching() {
  // 이미 실행 중이면 종료
  if (isCheckDataMatchingRunning) {
    console.log('⚠️  이미 알고리즘이 실행 중입니다. 중복 실행을 방지합니다.');
    return;
  }

  // 실행 플래그 설정
  isCheckDataMatchingRunning = true;

  console.log('\n========================================');
  console.log('🔍 데이터 매칭 확인 시작 (Arrow Down 키 순회)');
  console.log('========================================\n');

  // Chrome Storage에서 데이터 읽기
  chrome.storage.local.get(['attendanceExportData'], (result) => {
    if (!result.attendanceExportData) {
      console.log('❌ Chrome Storage에 attendanceExportData가 없습니다.');
      console.log('💡 먼저 "📤 데이터 출력" 버튼을 눌러 데이터를 확인하세요.');
      // 실행 플래그 해제
      isCheckDataMatchingRunning = false;
      return;
    }

    const exportData = result.attendanceExportData;
    console.log('✅ Chrome Storage 데이터 로드 성공:');
    console.log('   연도:', exportData.year);
    console.log('   월:', exportData.month);
    console.log('   타임스탬프:', exportData.timestamp);

    const studentDataMap = exportData.data;
    const studentNames = Object.keys(studentDataMap);
    console.log(`   학생 수: ${studentNames.length}명`);
    console.log(`   학생 목록: ${studentNames.join(', ')}\n`);

    // 각 학생의 데이터 출력
    studentNames.forEach(name => {
      const records = studentDataMap[name];
      console.log(`   📌 ${name}: ${records.length}개 기록`);
      records.forEach(record => {
        console.log(`      - 날짜: ${record.날짜}, 사유: ${record.사유}, 상태: ${record.상태}`);
      });
    });
    console.log('\n');

    // NEIS 테이블 찾기 (5개 열을 가진 비고 입력 그리드)
    console.log('========================================');
    console.log('📋 NEIS 테이블 찾기');
    console.log('========================================\n');

    const grids = document.querySelectorAll('div.cl-grid[role="grid"]');
    console.log(`🔍 전체 그리드 수: ${grids.length}개`);

    let targetGrid = null;
    let firstDataRow = null;

    for (let i = 0; i < grids.length; i++) {
      const grid = grids[i];
      console.log(`\n  그리드 ${i + 1} 검사 중...`);
      const rows = grid.querySelectorAll('div.cl-grid-row[role="row"]');
      console.log(`    - 행 수: ${rows.length}개`);

      for (let j = 0; j < rows.length; j++) {
        const row = rows[j];
        const cellCount = row.querySelectorAll('div.cl-grid-cell[role="gridcell"]').length;
        console.log(`    - 행 ${j + 1}: ${cellCount}개 셀`);

        if (cellCount === 5) {
          targetGrid = grid;
          firstDataRow = row;
          const ariaIndex = row.getAttribute('aria-rowindex');
          console.log('\n✅ 비고 입력 그리드 발견! (5개 열)');
          console.log(`✅ 첫 번째 데이터 행: aria-rowindex="${ariaIndex}"`);
          break;
        }
      }
      if (targetGrid) break;
    }

    if (!targetGrid || !firstDataRow) {
      console.error('\n❌ 비고 입력 그리드 또는 데이터 행을 찾을 수 없습니다.');
      console.error('💡 먼저 "📌 비고등록 버튼 클릭"을 눌러 비고 입력 화면을 여세요!');
      return;
    }

    const totalRows = parseInt(targetGrid.getAttribute('aria-rowcount')) || 0;
    console.log(`✓ 그리드 총 ${totalRows}개 행 (헤더 포함)\n`);

    // 첫 번째 행의 비고 셀 찾기
    const cells = firstDataRow.querySelectorAll('div.cl-grid-cell[role="gridcell"]');
    const firstNoteCell = Array.from(cells).find(cell => cell.querySelector('.cl-inputbox'));

    if (!firstNoteCell) {
      console.error('❌ 첫 번째 비고 셀을 찾을 수 없습니다.');
      return;
    }

    console.log('✓ 비고 셀 발견');
    console.log(`  시작 행: aria-rowindex="${firstDataRow.getAttribute('aria-rowindex')}"\n`);

    // 첫 번째 비고 셀에 포커스 설정 (스크롤 최소화)
    console.log('📍 첫 번째 비고 셀에 포커스를 설정합니다...\n');
    firstNoteCell.scrollIntoView({ behavior: 'instant', block: 'nearest' }); // center -> nearest로 변경하여 스크롤 최소화
    firstNoteCell.focus();
    firstNoteCell.click();

    // 매칭 결과 저장
    let matchCount = 0;
    let noMatchCount = 0;
    const processedRows = new Set();

    // Arrow Down 키 이벤트 생성 함수
    const pressArrowDown = (element) => {
      const arrowEvent = new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        code: 'ArrowDown',
        keyCode: 40,
        which: 40,
        bubbles: true,
        cancelable: true
      });
      element.dispatchEvent(arrowEvent);
    };

    // 현재 행의 데이터 추출 및 비교
    const checkCurrentRow = () => {
      const focusedElement = document.activeElement;
      let currentRow = focusedElement.closest('div.cl-grid-row[role="row"]');

      if (!currentRow) {
        console.warn('⚠️ 현재 행을 찾을 수 없습니다.');
        return null;
      }

      const ariaRowIndex = currentRow.getAttribute('aria-rowindex');

      // 헤더 행 건너뛰기
      if (ariaRowIndex === '1') {
        return null;
      }

      const cells = currentRow.querySelectorAll('div.cl-grid-cell[role="gridcell"]');

      // 학생 이름 (data-cellindex="1")
      const nameCell = Array.from(cells).find(cell =>
        cell.getAttribute('data-cellindex') === '1'
      );

      // 날짜 (data-cellindex="2")
      const dateCell = Array.from(cells).find(cell =>
        cell.getAttribute('data-cellindex') === '2'
      );

      // 비고 (.cl-inputbox가 있는 셀)
      const noteCell = Array.from(cells).find(cell =>
        cell.querySelector('.cl-inputbox')
      );

      if (!nameCell || !dateCell || !noteCell) {
        return null;
      }

      const studentName = nameCell.textContent.trim();
      const dateText = dateCell.textContent.trim();

      const inputBox = noteCell.querySelector('div.cl-inputbox');
      let noteValue = '';
      if (inputBox) {
        const textDiv = inputBox.querySelector('div.cl-text');
        if (textDiv) {
          noteValue = textDiv.textContent.trim();
        }
      }

      const rowKey = `${studentName}_${dateText}`;

      // 이미 처리한 행은 건너뛰기
      if (processedRows.has(rowKey)) {
        return null;
      }
      processedRows.add(rowKey);

      // 매칭 확인 시작
      console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
      console.log(`🔍 행 분석 (aria-rowindex: ${ariaRowIndex})`);
      console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
      console.log(`👤 학생 이름: "${studentName}"`);
      console.log(`📅 날짜 텍스트: "${dateText}"`);
      console.log(`📝 현재 비고 값: "${noteValue || '(비어있음)'}"`);

      // 날짜에서 일자 추출
      const dayNumber = extractDayNumber(dateText);
      if (!dayNumber) {
        console.log('❌ 날짜에서 일자를 추출할 수 없습니다');
        noMatchCount++;
        return { matched: false };
      }

      // Chrome Storage에서 학생 찾기
      console.log(`\n🔎 매칭 시도: 학생="${studentName}", 날짜="${dayNumber}"`);

      if (!studentDataMap[studentName]) {
        console.log(`❌ Chrome Storage에 "${studentName}" 학생이 없습니다`);
        console.log(`   사용 가능한 학생: ${studentNames.join(', ')}`);
        noMatchCount++;
        return { matched: false };
      }

      console.log(`✅ 학생 "${studentName}" 발견!`);
      const studentRecords = studentDataMap[studentName];
      console.log(`   이 학생의 기록: ${studentRecords.length}개`);

      // 날짜 매칭
      const matchedRecord = studentRecords.find(record => {
        console.log(`   비교: record.날짜="${record.날짜}" vs dayNumber="${dayNumber}" → ${record.날짜 === dayNumber ? '✅ 매칭!' : '❌ 불일치'}`);
        return record.날짜 === dayNumber;
      });

      if (!matchedRecord) {
        console.log(`❌ 날짜 "${dayNumber}"에 해당하는 기록이 없습니다`);
        console.log(`   이 학생의 날짜 목록: ${studentRecords.map(r => r.날짜).join(', ')}`);
        noMatchCount++;
        return { matched: false };
      }

      console.log(`✅✅ 매칭 성공!`);
      console.log(`   📌 매칭된 기록:`);
      console.log(`      - 날짜: ${matchedRecord.날짜}`);
      console.log(`      - 사유: ${matchedRecord.사유}`);
      console.log(`      - 상태: ${matchedRecord.상태}`);

      // 체험학습 → 현장체험학습 변환
      let finalReason = matchedRecord.사유;
      if (matchedRecord.사유 === "체험학습" || matchedRecord.상태 === "체험학습") {
        finalReason = "현장체험학습";
        console.log(`   🔄 변환: "체험학습" → "현장체험학습"`);
      }
      console.log(`   📝 최종 입력값: "${finalReason}"`);

      // 비고 셀이 비어있는지 확인
      if (noteValue) {
        console.log(`   ⚠️  비고 셀이 이미 채워져 있음: "${noteValue}"`);
        console.log(`   ℹ️  자동 입력 건너뜀`);
        matchCount++;
        return { matched: true, filled: false };
      } else {
        console.log(`   ✅ 비고 셀이 비어있음 → 자동 입력 시도!`);

        // 셀을 편집 모드로 만들기 (스크롤 최소화)
        noteCell.scrollIntoView({ behavior: 'instant', block: 'nearest' }); // center -> nearest로 변경하여 스크롤 최소화

        // inputBox 찾기
        const inputBox = noteCell.querySelector('div.cl-inputbox');
        console.log(`   🔍 inputBox 찾기:`, inputBox ? '✅ 발견' : '❌ 없음');

        if (!inputBox) {
          console.log(`   ❌ cl-inputbox를 찾을 수 없습니다`);
          console.log(`   noteCell HTML:`, noteCell.outerHTML.substring(0, 300));
          matchCount++;
          return { matched: true, filled: false };
        }

        // textDiv 찾기 (여러 방법 시도)
        let textDiv = inputBox.querySelector('div.cl-text');
        if (!textDiv) {
          // .cl-text로 재시도 (div 없이)
          textDiv = inputBox.querySelector('.cl-text');
        }
        console.log(`   🔍 textDiv 찾기:`, textDiv ? '✅ 발견' : '❌ 없음');

        if (!textDiv) {
          console.log(`   ❌ cl-text를 찾을 수 없습니다`);
          console.log(`   inputBox HTML:`, inputBox.outerHTML.substring(0, 400));
          console.log(`   inputBox children:`, inputBox.children.length);
          for (let i = 0; i < inputBox.children.length; i++) {
            console.log(`      child ${i}:`, inputBox.children[i].className, inputBox.children[i].tagName);
          }
          matchCount++;
          return { matched: true, filled: false };
        }

        // 편집 모드 활성화를 위한 여러 방법 시도
        // 1. 셀 자체에 포커스
        noteCell.focus();
        noteCell.click();

        // 2. inputBox 클릭
        inputBox.focus();
        inputBox.click();

        // 3. textDiv 클릭 및 더블클릭
        textDiv.focus();
        textDiv.click();

        // 더블클릭 이벤트 (편집 모드 진입)
        const dblclickEvent = new MouseEvent('dblclick', {
          view: window,
          bubbles: true,
          cancelable: true
        });
        textDiv.dispatchEvent(dblclickEvent);

        // Enter 키로 편집 모드 진입 시도
        const enterEvent = new KeyboardEvent('keydown', {
          key: 'Enter',
          code: 'Enter',
          keyCode: 13,
          which: 13,
          bubbles: true,
          cancelable: true
        });
        textDiv.dispatchEvent(enterEvent);

        matchCount++;
        return { matched: true, filled: true, value: finalReason, cell: noteCell, inputBox: inputBox, textDiv: textDiv };
      }

      matchCount++;
      return { matched: true, filled: false };
    };

    // Arrow Down으로 순회
    let currentRowIndex = 0;
    const maxRows = totalRows - 1; // 헤더 제외
    let consecutiveNullCount = 0;
    const maxConsecutiveNulls = 15; // 중간 행 누락 방지를 위해 증가 (5 -> 15)
    let isProcessingInput = false; // 입력 처리 중 플래그

    // div에 직접 입력하는 함수 (여러 곳에서 사용)
    const fillTextDivDirectly = (result) => {
      let textDiv = result.textDiv || result.inputBox.querySelector('div.cl-text');

      if (textDiv) {
        console.log(`   ⚠️  편집 모드 활성화 실패, div에 직접 입력 시도`);

        // 셀에 포커스
        result.cell.focus();
        result.cell.click();

        // textDiv 클릭 및 더블클릭
        textDiv.focus();
        textDiv.click();

        const dblclickEvent = new MouseEvent('dblclick', {
          view: window,
          bubbles: true,
          cancelable: true
        });
        textDiv.dispatchEvent(dblclickEvent);

        // 짧은 대기 후 값 설정
        setTimeout(() => {
          textDiv.textContent = result.value;
          textDiv.innerText = result.value; // innerText도 설정

          // input 이벤트 발생
          const inputEvent = new InputEvent('input', {
            bubbles: true,
            cancelable: true,
            inputType: 'insertText',
            data: result.value
          });
          textDiv.dispatchEvent(inputEvent);

          const inputEvent2 = new Event('input', { bubbles: true });
          textDiv.dispatchEvent(inputEvent2);

          // change 이벤트
          const changeEvent = new Event('change', { bubbles: true });
          textDiv.dispatchEvent(changeEvent);

          // Enter 키로 커밋
          const enterKeyDown = new KeyboardEvent('keydown', {
            key: 'Enter',
            code: 'Enter',
            keyCode: 13,
            which: 13,
            bubbles: true,
            cancelable: true
          });
          textDiv.dispatchEvent(enterKeyDown);

          // blur
          setTimeout(() => {
            textDiv.blur();
            result.cell.focus();

            console.log(`   ✅ div.cl-text에 직접 입력 완료! "${result.value}"`);

            // 값이 실제로 저장되었는지 확인
            setTimeout(() => {
              // textDiv를 다시 찾기 (DOM이 변경되었을 수 있음)
              const currentInputBox = result.cell.querySelector('div.cl-inputbox');
              const currentTextDiv = currentInputBox ?
                (currentInputBox.querySelector('input.cl-text') || currentInputBox.querySelector('div.cl-text')) : null;

              if (currentTextDiv) {
                const savedValue = currentTextDiv.value || currentTextDiv.textContent || currentTextDiv.innerText || '';
                console.log(`   🔍 커밋 후 최종 값 확인: "${savedValue}"`);

                if (savedValue === result.value || savedValue.trim() === result.value.trim()) {
                  console.log(`   ✅✅✅ 값이 정상적으로 저장되었습니다! "${result.value}"`);
                } else if (savedValue) {
                  console.log(`   ⚠️  값이 다르게 저장되었습니다. 예상: "${result.value}", 실제: "${savedValue}"`);
                  console.log(`   💡 값이 저장되었지만 예상과 다를 수 있습니다. 수동으로 확인해주세요.`);
                } else {
                  console.log(`   ⚠️  값이 저장되지 않았을 수 있습니다.`);
                  console.log(`   💡 수동으로 확인하고 필요시 다시 입력해주세요.`);
                }
              } else {
                console.log(`   ⚠️  textDiv를 다시 찾을 수 없습니다.`);
                console.log(`   💡 값이 저장되었는지 수동으로 확인해주세요.`);
              }

              console.log(`   ⏳ 1.5초 대기 후 다음 행으로 이동...`);

              setTimeout(() => {
                isProcessingInput = false; // 입력 처리 완료
                const currentFocus = result.cell;
                // 다음 행으로 이동 (마지막 행 체크는 isInGrid에서 처리)
                // 행이 로드될 시간을 주기 위해 대기 시간 증가
                pressArrowDown(currentFocus);
                setTimeout(traverseWithArrowDown, 300); // 100ms -> 300ms로 증가
              }, 1500);
            }, 500); // 값 저장 확인을 위한 대기 시간
          }, 100);
        }, 200);
      } else {
        console.log(`   ❌ div.cl-text도 찾을 수 없습니다`);
        isProcessingInput = false; // 입력 처리 완료
        const currentFocus = result.cell;
                // 다음 행으로 이동 (isInGrid와 consecutiveNullCount로 종료 판단)
                pressArrowDown(currentFocus);
                setTimeout(traverseWithArrowDown, 100);
      }
    };

    const traverseWithArrowDown = () => {
      try {
        const focusedElement = document.activeElement;
        const isInGrid = targetGrid.contains(focusedElement);

        // 입력 처리 중이면 종료하지 않음 (더 긴 대기 시간)
        if (isProcessingInput) {
          console.log(`   ⏳ 입력 처리 중이므로 대기...`);
          setTimeout(traverseWithArrowDown, 200); // 재시도 대기 시간 증가
          return;
        }

        // 디버깅: 현재 상태 로그 (매 10번째 행마다만 출력)
        if (currentRowIndex % 10 === 0 || currentRowIndex <= 3) {
          console.log(`   🔍 순회 상태: currentRowIndex=${currentRowIndex}, maxRows=${maxRows}, consecutiveNullCount=${consecutiveNullCount}, isInGrid=${isInGrid}`);
        }

        // 마지막 행도 처리할 수 있도록 currentRowIndex >= maxRows 조건 제거
        // 대신 입력 완료 후 다음 행으로 이동할 때 마지막 행인지 확인
        if (!isInGrid) {
          console.log(`   ⚠️  포커스가 그리드를 벗어났습니다.`);
          console.log(`   🔍 focusedElement:`, focusedElement);
          console.log(`   🔍 targetGrid:`, targetGrid);
          console.log('\n========================================');
          console.log('📊 매칭 결과 요약');
          console.log('========================================');
          console.log(`✅ 매칭 성공: ${matchCount}개`);
          console.log(`⚠️  매칭 실패: ${noMatchCount}개`);
          console.log(`📋 처리한 행: ${processedRows.size}개`);
          console.log('========================================\n');
          // 실행 플래그 해제
          isCheckDataMatchingRunning = false;
          return;
        }

        if (consecutiveNullCount >= maxConsecutiveNulls) {
          console.log(`   ⚠️  연속 ${maxConsecutiveNulls}번 데이터를 찾을 수 없어 순회를 종료합니다.`);
          console.log('\n========================================');
          console.log('📊 매칭 결과 요약');
          console.log('========================================');
          console.log(`✅ 매칭 성공: ${matchCount}개`);
          console.log(`⚠️  매칭 실패: ${noMatchCount}개`);
          console.log(`📋 처리한 행: ${processedRows.size}개`);
          console.log('========================================\n');
          // 실행 플래그 해제
          isCheckDataMatchingRunning = false;
          return;
        }

        const result = checkCurrentRow();

        if (result === null) {
          consecutiveNullCount++;
          currentRowIndex++;
          if (consecutiveNullCount <= 3 || currentRowIndex % 5 === 0) {
            console.log(`   ⏭️  행 ${currentRowIndex} 건너뜀 (매칭 없음, consecutiveNullCount=${consecutiveNullCount})`);
          }
          // 마지막 행까지 계속 진행 (isInGrid와 consecutiveNullCount로 종료 판단)
          // 행이 로드될 시간을 주기 위해 대기 시간 증가
          pressArrowDown(focusedElement);
          // 가상 스크롤로 인한 행 로딩 대기 시간 추가
          setTimeout(traverseWithArrowDown, 300); // 200ms -> 300ms로 증가
        } else if (result.filled) {
          // 값을 입력해야 하는 경우
          consecutiveNullCount = 0;
          currentRowIndex++;

          console.log(`   ⏳ 편집 모드 활성화 대기 중...`);

          // 입력 처리 시작
          isProcessingInput = true;

          // 편집 모드가 활성화될 때까지 대기 (더 긴 대기 시간)
          const waitForEditMode = (attempt = 0, maxAttempts = 10) => {
            if (attempt >= maxAttempts) {
              console.log(`   ⚠️  편집 모드 활성화 실패 (${maxAttempts}회 시도), div에 직접 입력 시도`);
              fillTextDivDirectly(result);
              return;
            }

            try {
              // 편집 모드 확인: 여러 방법으로 체크
              // 1. input.cl-text 요소 확인
              let inputElement = result.inputBox.querySelector('input.cl-text');

              // 2. contenteditable 속성 확인
              let textDiv = result.textDiv || result.inputBox.querySelector('div.cl-text');
              const isContentEditable = textDiv && (textDiv.contentEditable === 'true' || textDiv.getAttribute('contenteditable') === 'true');

              // 3. 편집 가능한 input 요소 확인 (type="text" 등)
              if (!inputElement) {
                inputElement = result.inputBox.querySelector('input[type="text"]');
              }

              if (inputElement) {
                // 편집 모드 성공 - input 요소에 값 설정
                console.log(`   ✅ 편집 모드 활성화됨 (input 발견, 시도 ${attempt + 1}/${maxAttempts})`);

                // 포커스 설정
                inputElement.focus();

                // 기존 값 선택 (있으면)
                inputElement.select();

                // 값 설정
                inputElement.value = result.value;
                console.log(`   📝 값 설정: "${result.value}"`);

                // input 이벤트 발생 (InputEvent 사용)
                const inputEvent = new InputEvent('input', {
                  bubbles: true,
                  cancelable: true,
                  inputType: 'insertText',
                  data: result.value
                });
                inputElement.dispatchEvent(inputEvent);
                console.log(`   ✅ InputEvent 발생`);

                // 일반 input 이벤트도 발생
                const inputEvent2 = new Event('input', { bubbles: true });
                inputElement.dispatchEvent(inputEvent2);
                console.log(`   ✅ input 이벤트 발생`);

                // change 이벤트 발생
                const changeEvent = new Event('change', { bubbles: true });
                inputElement.dispatchEvent(changeEvent);
                console.log(`   ✅ change 이벤트 발생`);

                // Enter 키 이벤트로 커밋 (keydown만으로도 충분할 수 있음)
                const enterKeyDown = new KeyboardEvent('keydown', {
                  key: 'Enter',
                  code: 'Enter',
                  keyCode: 13,
                  which: 13,
                  bubbles: true,
                  cancelable: true
                });
                inputElement.dispatchEvent(enterKeyDown);
                console.log(`   ✅ Enter keydown 이벤트 발생`);

                // 짧은 대기 후 blur로 포커스 해제하여 값 커밋
                setTimeout(() => {
                  inputElement.blur();
                  console.log(`   ✅ blur 처리 (포커스 해제)`);

                  // 셀에 다시 포커스하여 다음 행으로 이동 준비
                  result.cell.focus();

                  console.log(`   ✅✅✅ 자동 입력 완료! "${result.value}"`);
                  console.log(`   ⏳ 값 저장 대기 (1.5초)...`);

                  // 값이 저장될 때까지 충분히 대기
                  setTimeout(() => {
                    isProcessingInput = false; // 입력 처리 완료
                    const currentFocus = result.cell;
                    // 다음 행으로 이동 (isInGrid와 consecutiveNullCount로 종료 판단)
                    // 행이 로드될 시간을 주기 위해 대기 시간 증가
                    pressArrowDown(currentFocus);
                    setTimeout(traverseWithArrowDown, 300); // 100ms -> 300ms로 증가
                  }, 1500);
                }, 100);
              } else if (isContentEditable && textDiv) {
                // contenteditable 모드
                console.log(`   ✅ 편집 모드 활성화됨 (contenteditable, 시도 ${attempt + 1}/${maxAttempts})`);

                textDiv.focus();

                // 기존 내용 선택 및 교체
                const range = document.createRange();
                range.selectNodeContents(textDiv);
                const selection = window.getSelection();
                selection.removeAllRanges();
                selection.addRange(range);

                // 값 설정
                textDiv.textContent = result.value;
                console.log(`   📝 값 설정: "${result.value}"`);

                // input 이벤트 발생
                const inputEvent = new InputEvent('input', {
                  bubbles: true,
                  cancelable: true,
                  inputType: 'insertText',
                  data: result.value
                });
                textDiv.dispatchEvent(inputEvent);

                // Enter 키로 커밋
                setTimeout(() => {
                  const enterKeyDown = new KeyboardEvent('keydown', {
                    key: 'Enter',
                    code: 'Enter',
                    keyCode: 13,
                    which: 13,
                    bubbles: true,
                    cancelable: true
                  });
                  textDiv.dispatchEvent(enterKeyDown);

                  // blur로 커밋
                  textDiv.blur();
                  result.cell.focus();

                  console.log(`   ✅✅✅ 자동 입력 완료! "${result.value}"`);

                  setTimeout(() => {
                    isProcessingInput = false; // 입력 처리 완료
                    const currentFocus = result.cell;
                    // 다음 행으로 이동 (isInGrid와 consecutiveNullCount로 종료 판단)
                    // 행이 로드될 시간을 주기 위해 대기 시간 증가
                    pressArrowDown(currentFocus);
                    setTimeout(traverseWithArrowDown, 300); // 100ms -> 300ms로 증가
                  }, 1500);
                }, 100);
              } else {
                // 아직 편집 모드가 아니면 재시도
                setTimeout(() => waitForEditMode(attempt + 1, maxAttempts), 100);
              }
            } catch (error) {
              console.error(`   ❌ 입력 중 오류 (시도 ${attempt + 1}):`, error);
              if (attempt >= maxAttempts - 1) {
                fillTextDivDirectly(result);
              } else {
                setTimeout(() => waitForEditMode(attempt + 1, maxAttempts), 100);
              }
            }
          };

          // fillTextDivDirectly 함수는 이미 외부에 정의되어 있음 (중복 제거)

          // 편집 모드 대기 시작
          waitForEditMode();
        } else {
          // 매칭은 되었지만 이미 값이 있는 경우
          consecutiveNullCount = 0;
          currentRowIndex++;
          // 다음 행으로 이동 (isInGrid와 consecutiveNullCount로 종료 판단)
          // 행이 로드될 시간을 주기 위해 대기 시간 증가
          pressArrowDown(focusedElement);
          setTimeout(traverseWithArrowDown, 200); // 100ms -> 200ms로 증가
        }

      } catch (error) {
        console.error('순회 중 오류:', error);
        console.log('\n========================================');
        console.log('📊 매칭 결과 요약 (오류 발생)');
        console.log('========================================');
        console.log(`✅ 매칭 성공: ${matchCount}개`);
        console.log(`⚠️  매칭 실패: ${noMatchCount}개`);
        console.log(`📋 처리한 행: ${processedRows.size}개`);
        console.log('========================================\n');
      }
    };

    // 첫 번째 행부터 시작 (먼저 첫 번째 행을 체크)
    setTimeout(() => {
      // 첫 번째 행을 먼저 체크
      const firstResult = checkCurrentRow();
      if (firstResult && firstResult.filled) {
        // 첫 번째 행에 입력이 필요한 경우
        console.log(`   📌 첫 번째 행에서 매칭 발견! 입력을 시작합니다.`);
        consecutiveNullCount = 0;
        isProcessingInput = true;

        // 마지막 행인지 확인
        const isLastRow = currentRowIndex >= maxRows - 1;
        if (isLastRow) {
          console.log(`   ⚠️  첫 번째 행이 마지막 행입니다. 입력 후 종료합니다.`);
        }

        currentRowIndex++;

        // 입력 처리 (기존 waitForEditMode 로직 재사용)
        const result = firstResult;
        console.log(`   ⏳ 편집 모드 활성화 대기 중...`);

        // waitForEditMode 함수 호출을 위해 기존 로직 사용
        // waitForEditMode는 나중에 정의되므로 여기서 직접 처리
        const waitForEditModeFirst = (attempt = 0, maxAttempts = 10) => {
          if (attempt >= maxAttempts) {
            console.log(`   ⚠️  편집 모드 활성화 실패 (${maxAttempts}회 시도), div에 직접 입력 시도`);
            fillTextDivDirectly(result);
            return;
          }

          try {
            let inputElement = result.inputBox.querySelector('input.cl-text');
            let textDiv = result.textDiv || result.inputBox.querySelector('div.cl-text');
            const isContentEditable = textDiv && (textDiv.contentEditable === 'true' || textDiv.getAttribute('contenteditable') === 'true');

            if (!inputElement) {
              inputElement = result.inputBox.querySelector('input[type="text"]');
            }

            if (inputElement) {
              console.log(`   ✅ 편집 모드 활성화됨 (input 발견, 시도 ${attempt + 1}/${maxAttempts})`);
              inputElement.focus();
              inputElement.select();
              inputElement.value = result.value;
              console.log(`   📝 값 설정: "${result.value}"`);

              const inputEvent = new InputEvent('input', {
                bubbles: true,
                cancelable: true,
                inputType: 'insertText',
                data: result.value
              });
              inputElement.dispatchEvent(inputEvent);

              const inputEvent2 = new Event('input', { bubbles: true });
              inputElement.dispatchEvent(inputEvent2);

              const changeEvent = new Event('change', { bubbles: true });
              inputElement.dispatchEvent(changeEvent);

              const enterKeyDown = new KeyboardEvent('keydown', {
                key: 'Enter',
                code: 'Enter',
                keyCode: 13,
                which: 13,
                bubbles: true,
                cancelable: true
              });
              inputElement.dispatchEvent(enterKeyDown);

              setTimeout(() => {
                inputElement.blur();
                result.cell.focus();
                console.log(`   ✅✅✅ 첫 번째 행 입력 완료! "${result.value}"`);

                setTimeout(() => {
                  isProcessingInput = false;
                  if (isLastRow) {
                    console.log(`   ✅ 첫 번째 행(마지막 행) 입력 완료. 순회를 종료합니다.`);
                    console.log('\n========================================');
                    console.log('📊 매칭 결과 요약');
                    console.log('========================================');
                    console.log(`✅ 매칭 성공: ${matchCount + 1}개`);
                    console.log(`⚠️  매칭 실패: ${noMatchCount}개`);
                    console.log(`📋 처리한 행: ${processedRows.size + 1}개`);
                    console.log('========================================\n');
                    // 실행 플래그 해제
                    isCheckDataMatchingRunning = false;
                  } else {
                    const currentFocus = result.cell;
                    // 행이 로드될 시간을 주기 위해 대기 시간 증가
                    pressArrowDown(currentFocus);
                    setTimeout(traverseWithArrowDown, 300); // 100ms -> 300ms로 증가
                  }
                }, 1500);
              }, 100);
            } else if (isContentEditable && textDiv) {
              console.log(`   ✅ 편집 모드 활성화됨 (contenteditable, 시도 ${attempt + 1}/${maxAttempts})`);
              textDiv.focus();
              const range = document.createRange();
              range.selectNodeContents(textDiv);
              const selection = window.getSelection();
              selection.removeAllRanges();
              selection.addRange(range);
              textDiv.textContent = result.value;

              const inputEvent = new InputEvent('input', {
                bubbles: true,
                cancelable: true,
                inputType: 'insertText',
                data: result.value
              });
              textDiv.dispatchEvent(inputEvent);

              setTimeout(() => {
                const enterKeyDown = new KeyboardEvent('keydown', {
                  key: 'Enter',
                  code: 'Enter',
                  keyCode: 13,
                  which: 13,
                  bubbles: true,
                  cancelable: true
                });
                textDiv.dispatchEvent(enterKeyDown);
                textDiv.blur();
                result.cell.focus();
                console.log(`   ✅✅✅ 첫 번째 행 입력 완료! "${result.value}"`);

                setTimeout(() => {
                  isProcessingInput = false;
                  if (isLastRow) {
                    console.log(`   ✅ 첫 번째 행(마지막 행) 입력 완료. 순회를 종료합니다.`);
                    console.log('\n========================================');
                    console.log('📊 매칭 결과 요약');
                    console.log('========================================');
                    console.log(`✅ 매칭 성공: ${matchCount + 1}개`);
                    console.log(`⚠️  매칭 실패: ${noMatchCount}개`);
                    console.log(`📋 처리한 행: ${processedRows.size + 1}개`);
                    console.log('========================================\n');
                    // 실행 플래그 해제
                    isCheckDataMatchingRunning = false;
                  } else {
                    const currentFocus = result.cell;
                    // 행이 로드될 시간을 주기 위해 대기 시간 증가
                    pressArrowDown(currentFocus);
                    setTimeout(traverseWithArrowDown, 300); // 100ms -> 300ms로 증가
                  }
                }, 1500);
              }, 100);
            } else {
              if (attempt < 3) {
                console.log(`   🔄 편집 모드 진입 재시도 (시도 ${attempt + 1}/${maxAttempts})...`);
                result.cell.focus();
                result.cell.click();
                if (textDiv) {
                  textDiv.focus();
                  textDiv.click();
                  const dblclickEvent = new MouseEvent('dblclick', {
                    view: window,
                    bubbles: true,
                    cancelable: true,
                    detail: 2
                  });
                  textDiv.dispatchEvent(dblclickEvent);
                  const f2Event = new KeyboardEvent('keydown', {
                    key: 'F2',
                    code: 'F2',
                    keyCode: 113,
                    which: 113,
                    bubbles: true,
                    cancelable: true
                  });
                  textDiv.dispatchEvent(f2Event);
                }
                setTimeout(() => waitForEditModeFirst(attempt + 1, maxAttempts), 200);
              } else {
                setTimeout(() => waitForEditModeFirst(attempt + 1, maxAttempts), 100);
              }
            }
          } catch (error) {
            console.error(`   ❌ 입력 중 오류 (시도 ${attempt + 1}):`, error);
            if (attempt >= maxAttempts - 1) {
              fillTextDivDirectly(result);
            } else {
              setTimeout(() => waitForEditModeFirst(attempt + 1, maxAttempts), 100);
            }
          }
        };

        waitForEditModeFirst();
      } else {
        // 첫 번째 행에 입력이 필요 없으면 순회 시작
        if (firstResult === null) {
          consecutiveNullCount++;
          currentRowIndex++;
        } else {
          consecutiveNullCount = 0;
          currentRowIndex++;
        }
        traverseWithArrowDown();
      }
    }, 300); // 첫 번째 행 포커스 후 충분한 대기 시간
  });
}

/**
 * Playwright처럼 정확한 위치에 클릭 이벤트 발생
 */
function simulateRealClick(element) {
  console.log('🖱️ 실제 클릭 시뮬레이션 시작...');

  // 요소의 실제 위치 계산
  const rect = element.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;

  console.log(`  📍 클릭 위치: (${x}, ${y})`);

  // 요소가 보이도록 스크롤
  element.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'center' });
  console.log('  ✓ 요소로 스크롤');

  // mousedown 이벤트
  const mousedownEvent = new MouseEvent('mousedown', {
    bubbles: true,
    cancelable: true,
    view: window,
    button: 0,
    buttons: 1,
    clientX: x,
    clientY: y,
    screenX: x,
    screenY: y
  });
  element.dispatchEvent(mousedownEvent);
  console.log('  ✓ mousedown 이벤트');

  // mouseup 이벤트
  const mouseupEvent = new MouseEvent('mouseup', {
    bubbles: true,
    cancelable: true,
    view: window,
    button: 0,
    buttons: 0,
    clientX: x,
    clientY: y,
    screenX: x,
    screenY: y
  });
  element.dispatchEvent(mouseupEvent);
  console.log('  ✓ mouseup 이벤트');

  // click 이벤트
  const clickEvent = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    view: window,
    button: 0,
    buttons: 0,
    clientX: x,
    clientY: y,
    screenX: x,
    screenY: y,
    detail: 1
  });
  element.dispatchEvent(clickEvent);
  element.click();
  console.log('  ✓ click 이벤트');

  // focus
  element.focus();
  console.log('  ✓ focus 실행');
}

/**
 * 대화상자가 포커스를 가져가지 못하도록 방지
 */
// ❌ preventDialogFocus() 함수 제거됨
// 이 함수는 dialog의 focus를 차단하여 입력 필드 활성화를 방해했습니다.
// 이제 dialog가 자연스럽게 focus를 관리하도록 합니다.

/**
 * 입력 필드를 활성화하는 함수 (Playwright 실험 결과 적용)
 * 핵심 발견: DIV를 contentEditable='true'로 설정하면 편집 가능!
 */
function forceActivateInputField(divElement) {
  console.log('🔧 입력 필드 활성화 시작 (ContentEditable 방식)...\n');

  // DIV를 contentEditable로 설정 (핵심!)
  console.log('📝 DIV contentEditable 설정...');
  console.log('  현재 contentEditable:', divElement.contentEditable);
  console.log('  현재 isContentEditable:', divElement.isContentEditable);

  divElement.contentEditable = 'true';

  console.log('  ✓ contentEditable = true 설정 완료');
  console.log('  새 contentEditable:', divElement.contentEditable);
  console.log('  새 isContentEditable:', divElement.isContentEditable);

  // DIV에 포커스
  divElement.focus();
  console.log('  ✓ DIV에 포커스');

  // 확인
  const isFocused = document.activeElement === divElement;
  console.log('  ✓ 포커스 확인:', isFocused ? '✅ 성공' : '❌ 실패');
  console.log('  📍 현재 activeElement:', document.activeElement);

  console.log('\n✅ ContentEditable 방식 활성화 완료!\n');
}

/**
 * 출결비고입력 팝업의 첫 번째 텍스트 입력란을 활성화하는 함수
 * Playwright 실험을 바탕으로 만든 새로운 함수 - 강력 활성화 버전
 */
function activateFirstNoteInputField() {
  console.log('========================================');
  console.log('🎯 첫 번째 비고 입력 필드 활성화 시작');
  console.log('========================================\n');

  try {
    let firstInput = null;
    let methodUsed = '';

    // 먼저 출결비고입력 팝업 찾기
    const dialog = document.querySelector('div.cl-dialog[aria-label="출결비고입력"]');

    if (!dialog) {
      console.error('❌ 출결비고입력 팝업을 찾을 수 없습니다');
      console.log('💡 출결비고입력 팝업을 먼저 열어주세요');
      console.log('========================================\n');
      return {
        success: false,
        message: '출결비고입력 팝업을 찾을 수 없습니다. 팝업을 먼저 열어주세요.',
        error: 'DIALOG_NOT_FOUND'
      };
    }

    console.log('✅ 출결비고입력 팝업 발견');
    console.log('📍 팝업:', dialog);
    console.log('');

    // 방법 1: 팝업 내에서 5개 열을 가진 그리드의 첫 번째 비고 입력란 찾기 (DIV 사용)
    console.log('🔍 방법 1: 그리드에서 div.cl-text 찾기...');
    const grids = dialog.querySelectorAll('div.cl-grid[role="grid"]');
    console.log(`📊 팝업 내 그리드 수: ${grids.length}개`);

    for (let i = 0; i < grids.length; i++) {
      const grid = grids[i];
      const rows = grid.querySelectorAll('div.cl-grid-row[role="row"]');
      console.log(`   그리드[${i}]: ${rows.length}개 행 (헤더 포함)`);

      // 모든 데이터 행을 확인하여 비어있는 첫 번째 비고 칸 찾기
      if (rows.length > 1) {
        console.log(`   데이터 행 ${rows.length - 1}개 검색 시작 (헤더 제외)`);

        for (let rowIdx = 1; rowIdx < rows.length; rowIdx++) {
          const dataRow = rows[rowIdx];
          const cells = dataRow.querySelectorAll('div.cl-grid-cell[role="gridcell"]');

          if (cells.length === 5) {
            const noteCell = cells[cells.length - 1]; // 마지막 셀 (비고 칸)

            // 비고 칸이 비어있는지 확인
            const inputBox = noteCell.querySelector('div.cl-inputbox');
            let isEmpty = true;

            if (inputBox) {
              const textContent = inputBox.textContent || inputBox.innerText || '';
              isEmpty = textContent.trim() === '';
            }

            console.log(`   행[${rowIdx}]: 비고 칸 ${isEmpty ? '비어있음 ✅' : '데이터 있음 ⏭️'}`);

            // 비어있는 칸을 찾으면
            if (isEmpty) {
              console.log(`✓ 비어있는 비고 칸 발견! (행 ${rowIdx})`);

              // div.cl-inputbox 안의 편집 요소 찾기
              let divInCell = null;

              if (inputBox) {
                console.log('   ✓ cl-inputbox 발견');
                // inputbox 안에서 cl-text 찾기
                divInCell = inputBox.querySelector('div.cl-text') || inputBox.querySelector('.cl-text');

                // 못 찾으면 inputbox 자체를 사용
                if (!divInCell) {
                  console.log('   💡 cl-inputbox 안에 cl-text가 없음, inputbox 자체를 사용');
                  divInCell = inputBox;
                }
              } else {
                // inputbox가 없으면 직접 cl-text 찾기
                divInCell = noteCell.querySelector('div.cl-text') || noteCell.querySelector('.cl-text');
              }

              if (divInCell) {
                firstInput = divInCell;
                console.log('✅ 방법 1 성공: 비어있는 편집 요소 발견!');
                console.log('📍 Element:', divInCell);
                console.log('📝 tagName:', divInCell.tagName);
                console.log('📝 className:', divInCell.className);
                console.log('📝 행 번호:', rowIdx);
                methodUsed = 'first-empty-note-cell';
                break;
              } else {
                console.log('   ⚠️ noteCell에서 편집 요소를 찾을 수 없음');
              }
            }
          }
        }

        if (firstInput) {
          break; // 그리드 루프 종료
        }
      }
    }

    if (!firstInput) {
      console.error('❌ 첫 번째 비고 입력 필드를 찾을 수 없습니다');
      console.log('========================================\n');
      return {
        success: false,
        message: '첫 번째 비고 입력 필드를 찾을 수 없습니다.',
        error: 'INPUT_FIELD_NOT_FOUND'
      };
    }

    // 입력 필드 정보 출력
    console.log('📍 Element:', firstInput);
    console.log('📝 tagName:', firstInput.tagName);
    console.log('📝 className:', firstInput.className);
    console.log('📝 data-ndid:', firstInput.getAttribute('data-ndid'));

    const isDivElement = firstInput.tagName === 'DIV';
    if (isDivElement) {
      console.log('📝 현재 값 (textContent):', firstInput.textContent || '(비어있음)');
      console.log('📝 contentEditable:', firstInput.contentEditable);
    } else {
      console.log('📝 현재 값 (value):', firstInput.value);
      console.log('📝 readonly:', firstInput.hasAttribute('readonly'));
      console.log('📝 disabled:', firstInput.hasAttribute('disabled'));
    }
    console.log('');

    // 매크로처럼 마우스 클릭 시뮬레이션
    console.log('🖱️ 매크로 클릭 시뮬레이션 시작...');

    // 요소의 위치 계산
    const rect = firstInput.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;

    console.log(`   클릭 위치: (${Math.round(x)}, ${Math.round(y)})`);

    // mousedown 이벤트
    const mousedownEvent = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
      view: window,
      button: 0,
      buttons: 1,
      clientX: x,
      clientY: y,
      screenX: x,
      screenY: y
    });
    firstInput.dispatchEvent(mousedownEvent);
    console.log('   ✓ mousedown 이벤트 발생');

    // 짧은 지연 후 mouseup
    setTimeout(() => {
      // mouseup 이벤트
      const mouseupEvent = new MouseEvent('mouseup', {
        bubbles: true,
        cancelable: true,
        view: window,
        button: 0,
        buttons: 0,
        clientX: x,
        clientY: y,
        screenX: x,
        screenY: y
      });
      firstInput.dispatchEvent(mouseupEvent);
      console.log('   ✓ mouseup 이벤트 발생');

      // click 이벤트
      const clickEvent = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        view: window,
        button: 0,
        buttons: 0,
        clientX: x,
        clientY: y,
        screenX: x,
        screenY: y,
        detail: 1
      });
      firstInput.dispatchEvent(clickEvent);
      console.log('   ✓ click 이벤트 발생');

      // 더블클릭도 시도 (편집 모드 활성화를 위해)
      const dblclickEvent = new MouseEvent('dblclick', {
        bubbles: true,
        cancelable: true,
        view: window,
        button: 0,
        buttons: 0,
        clientX: x,
        clientY: y,
        screenX: x,
        screenY: y,
        detail: 2
      });
      firstInput.dispatchEvent(dblclickEvent);
      console.log('   ✓ dblclick 이벤트 발생');

    }, 50);

    console.log('✅ 매크로 클릭 시뮬레이션 완료');

    // 강력 활성화 실행
    forceActivateInputField(firstInput);

    // 활성화 확인 (즉시)
    const isActive = document.activeElement === firstInput;
    console.log(`🔍 활성화 확인 (즉시): ${isActive ? '✅ 성공' : '❌ 실패'}`);
    console.log(`📍 현재 activeElement:`, document.activeElement);
    console.log('========================================\n');

    // 최종 확인 (300ms 후 - 모든 focus 재시도 후)
    setTimeout(() => {
      const activeEl = document.activeElement;

      // DIV 또는 동적 생성된 INPUT이 포커스되었는지 확인
      const isDivFocused = activeEl === firstInput;
      const isInputFocused = activeEl.tagName === 'INPUT' &&
                            activeEl.classList.contains('cl-text') &&
                            activeEl.getAttribute('aria-label')?.includes('비고');
      const isFinalActive = isDivFocused || isInputFocused;

      console.log('========================================');
      console.log('🏁 최종 활성화 확인 (300ms 후)');
      console.log('========================================');
      console.log(`🔍 포커스 상태: ${isFinalActive ? '✅ 성공' : '❌ 실패'}`);
      console.log(`📍 현재 activeElement:`, activeEl);
      console.log(`📍 activeElement 태그:`, activeEl.tagName);
      console.log(`📍 DIV 포커스: ${isDivFocused ? '✅' : '❌'}`);
      console.log(`📍 INPUT 포커스: ${isInputFocused ? '✅' : '❌'}`);

      if (isFinalActive) {
        console.log('');
        console.log('✅✅✅ 성공! 입력 필드가 활성화되었습니다! ✅✅✅');
        console.log('💡 이제 키보드로 바로 입력할 수 있습니다!');
        console.log('💡 커서가 깜박거리는지 확인하세요!');
        console.log('');
      } else {
        console.log('');
        console.log('❌❌❌ 포커스 실패 ❌❌❌');
        console.log(`현재 포커스: ${activeEl.getAttribute('aria-label') || activeEl.className}`);
        console.log('');
      }

      // 입력 필드 활성화 완료 - 커서만 표시
      const isDiv = firstInput.tagName === 'DIV';
      const originalValue = isDiv ? (firstInput.textContent || firstInput.innerHTML) : firstInput.value;

      console.log('');
      console.log('✅ 입력 필드 활성화 완료!');
      console.log(`   요소 타입: ${firstInput.tagName}`);
      console.log(`   현재 값: "${originalValue}"`);
      console.log('   💡 커서가 깜박이고 있습니다. 바로 입력하세요!');
      console.log('');

      console.log('========================================\n');
    }, 300);

    const currentValue = isDivElement ? (firstInput.textContent || firstInput.innerHTML) : firstInput.value;

    return {
      success: true,
      message: '첫 번째 비고 입력 필드가 강력하게 활성화되었습니다. F12 콘솔을 확인하세요.',
      method: methodUsed,
      elementType: firstInput.tagName,
      dataNdid: firstInput.getAttribute('data-ndid'),
      value: currentValue,
      isActiveElement: isActive,
      readonly: firstInput.hasAttribute('readonly'),
      disabled: firstInput.hasAttribute('disabled'),
      contentEditable: isDivElement ? firstInput.contentEditable : 'N/A'
    };

  } catch (error) {
    console.error('❌ 오류 발생:', error);
    console.log('========================================\n');

    return {
      success: false,
      message: '입력 필드 활성화 중 오류가 발생했습니다.',
      error: error.message
    };
  }
}
