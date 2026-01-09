# 나이스 출결 데이터 추출 형식 가이드

## 📊 개요

이 Chrome 익스텐션은 나이스(NEIS) 출결 관리 시스템의 캘린더에서 학생들의 병결, 법정감염병, 체험학습 등의 출결 정보를 자동으로 추출합니다.

---

## 🎯 데이터 추출 대상

### 추출 가능한 출결 상태

| 상태 | 색상 | RGB 값 | 아이콘 |
|------|------|--------|--------|
| **병결** | 파란색 | rgb(59, 130, 246) | 💊 |
| **법정전염병** | 빨간색 | rgb(239, 68, 68) | ⚕️ |
| **체험학습** | 보라색 | rgb(139, 92, 246) | 📚 |
| **기타** | 기타 색상 | - | 📝 |

---

## 📥 데이터 추출 방식

### 1. HTML DOM 구조

익스텐션은 다음과 같은 DOM 구조에서 데이터를 추출합니다:

```html
<div class="calendar-day">
  <span class="day-number">7</span>
  <div class="special-status-names">
    <span class="status-name" style="color: rgb(59, 130, 246);">김규민 (감기)</span>
    <span class="status-name" style="color: rgb(239, 68, 68);">강서현 (A형독감)</span>
    <span class="status-name" style="color: rgb(139, 92, 246);">이준서 (박물관 견학)</span>
  </div>
</div>
```

### 2. 추출 프로세스

1. **날짜 식별**: `.calendar-day` 요소의 `.day-number`에서 날짜 추출
2. **학생 정보 파싱**: `.status-name` 요소에서 학생 이름과 사유 추출
   - 텍스트 형식: `"학생이름 (사유)"` 또는 `"학생이름"`
   - 정규식: `/^(.+?)\s*(?:\((.+?)\))?$/`
3. **상태 구분**: `style.color` 속성의 RGB 값으로 출결 상태 판별
4. **다른 달 제외**: `.other-month` 클래스가 있는 날짜는 제외

### 3. 데이터 추출 함수

**파일**: `content.js`
**함수**: `extractCalendarData()`

```javascript
// 핵심 로직
const calendarDays = document.querySelectorAll('.calendar-day');
calendarDays.forEach(dayElement => {
  const dayNumber = dayElement.querySelector('.day-number').textContent.trim();
  const statusNames = dayElement.querySelectorAll('.status-name');

  statusNames.forEach(statusElement => {
    const text = statusElement.textContent.trim();
    const color = statusElement.style.color;

    // "김규민 (감기)" 형식 파싱
    const match = text.match(/^(.+?)\s*(?:\((.+?)\))?$/);
    const studentName = match[1].trim();
    const reason = match[2] ? match[2].trim() : '';

    // RGB 값으로 상태 구분
    let statusType = '기타';
    if (color.includes('59, 130, 246')) statusType = '병결';
    else if (color.includes('239, 68, 68')) statusType = '법정전염병';
    else if (color.includes('139, 92, 246')) statusType = '체험학습';
  });
});
```

---

## 💾 추출된 데이터 형식

### Chrome Storage 저장 형식

익스텐션은 추출한 데이터를 `chrome.storage.local`에 다음 형식으로 저장합니다:

```json
{
  "attendanceExportData": {
    "year": 2024,
    "month": 12,
    "timestamp": "2024-12-16T08:30:00.000Z",
    "data": {
      "김규민": [
        {
          "날짜": "7",
          "상태": "병결",
          "사유": "감기"
        },
        {
          "날짜": "15",
          "상태": "병결",
          "사유": "독감"
        }
      ],
      "강서현": [
        {
          "날짜": "7",
          "상태": "법정전염병",
          "사유": "A형독감"
        }
      ],
      "이준서": [
        {
          "날짜": "10",
          "상태": "체험학습",
          "사유": "박물관 견학"
        },
        {
          "날짜": "11",
          "상태": "체험학습",
          "사유": "박물관 견학"
        }
      ]
    }
  }
}
```

### 데이터 구조 설명

#### 최상위 객체
| 필드 | 타입 | 설명 | 예시 |
|------|------|------|------|
| `year` | Number | 추출된 데이터의 연도 | `2024` |
| `month` | Number | 추출된 데이터의 월 (1-12) | `12` |
| `timestamp` | String | ISO 8601 형식의 추출 시간 | `"2024-12-16T08:30:00.000Z"` |
| `data` | Object | 학생별 출결 데이터 | (아래 참조) |

#### data 객체 (학생별 데이터)
- **키**: 학생 이름 (String)
- **값**: 출결 기록 배열 (Array)

#### 출결 기록 객체
| 필드 | 타입 | 설명 | 예시 |
|------|------|------|------|
| `날짜` | String | 해당 월의 날짜 (1-31) | `"7"` |
| `상태` | String | 출결 상태 | `"병결"`, `"법정전염병"`, `"체험학습"` |
| `사유` | String | 출결 사유 | `"감기"`, `"A형독감"`, `"박물관 견학"` |

---

## 📤 데이터 추출 방법

### 방법 1: 자동 추출 (권장)

1. 나이스 출석 관리 페이지 접속
2. 캘린더가 표시된 화면에서 익스텐션 아이콘 클릭
3. **"📥 데이터 추출 (자동)"** 버튼 클릭
4. 콘솔 확인 (F12 → Console):
   ```
   ✅ 추출 완료! 총 3명의 학생, 5건의 기록
   ✅ 데이터가 chrome.storage.local에 저장되었습니다!
   ```

### 방법 2: 수동 추출

1. 나이스 출석 관리 페이지에서 F12 (개발자 도구) 열기
2. Console 탭 선택
3. 익스텐션 팝업에서 **"📥 데이터 추출 (콘솔)"** 버튼 클릭
4. 콘솔에 추출된 데이터 확인

---

## 🔍 추출 데이터 확인 방법

### 방법 1: Chrome DevTools Console

```javascript
// Chrome Storage에서 직접 조회
chrome.storage.local.get(['attendanceExportData'], (result) => {
  console.log(result.attendanceExportData);
});
```

### 방법 2: 익스텐션 팝업 사용

1. 임의의 Chrome 페이지 열기
2. 익스텐션 아이콘 클릭
3. **"📤 데이터 출력"** 버튼 클릭
4. F12 → Console에서 다음 형식으로 출력 확인:

```
========================================
📅 2024년 12월 출결 데이터
⏰ 저장 시간: 2024. 12. 16. 오후 5:30:00
========================================

========================================
👥 학생별 출결 데이터
========================================

📌 김규민 (총 2건)
──────────────────────────────────────────────────
  1. 7일 - 💊 병결 (감기)
  2. 15일 - 💊 병결 (독감)
  📅 날짜: 7일, 15일

📌 강서현 (총 1건)
──────────────────────────────────────────────────
  1. 7일 - ⚕️ 법정전염병 (A형독감)
  📅 날짜: 7일

✅ 출력 완료! 총 2명의 학생, 3건의 기록
```

---

## 🔄 데이터 활용 예시

### 1. JSON으로 내보내기

```javascript
chrome.storage.local.get(['attendanceExportData'], (result) => {
  const json = JSON.stringify(result.attendanceExportData, null, 2);

  // 콘솔에 출력
  console.log(json);

  // 파일로 다운로드
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `출결데이터_${result.attendanceExportData.year}년${result.attendanceExportData.month}월.json`;
  a.click();
});
```

### 2. 학생별 통계 계산

```javascript
chrome.storage.local.get(['attendanceExportData'], (result) => {
  const data = result.attendanceExportData.data;

  Object.keys(data).forEach(studentName => {
    const records = data[studentName];
    const totalDays = records.length;

    const stats = {
      병결: records.filter(r => r.상태 === '병결').length,
      법정전염병: records.filter(r => r.상태 === '법정전염병').length,
      체험학습: records.filter(r => r.상태 === '체험학습').length
    };

    console.log(`${studentName}: 총 ${totalDays}일`, stats);
  });
});
```

### 3. Excel/CSV 형식 변환

```javascript
chrome.storage.local.get(['attendanceExportData'], (result) => {
  const data = result.attendanceExportData.data;

  // CSV 헤더
  let csv = '학생이름,날짜,상태,사유\n';

  // 각 학생 데이터 추가
  Object.keys(data).forEach(studentName => {
    data[studentName].forEach(record => {
      csv += `${studentName},${record.날짜},${record.상태},${record.사유}\n`;
    });
  });

  console.log(csv);
});
```

**출력 예시**:
```csv
학생이름,날짜,상태,사유
김규민,7,병결,감기
김규민,15,병결,독감
강서현,7,법정전염병,A형독감
이준서,10,체험학습,박물관 견학
```

---

## 🔧 자동 일괄 입력 기능

### 데이터 → 나이스 자동 입력

추출한 데이터를 나이스 시스템에 자동으로 입력할 수 있습니다.

#### 입력 로직

```javascript
// popup.js의 startAutoBatchInput() 함수
chrome.storage.local.get(['attendanceExportData'], (result) => {
  const studentData = result.attendanceExportData.data;

  Object.keys(studentData).forEach(studentName => {
    studentData[studentName].forEach(record => {
      // 상태에 따라 reasonType 결정
      let reasonType;
      if (record.상태 === '체험학습' ||
          record.상태 === '법정감염병' ||
          record.상태 === '법정전염병') {
        reasonType = '04'; // 출석인정 (결석)
      } else {
        reasonType = '01'; // 질병 (결석)
      }

      // content.js에 입력 요청
      chrome.tabs.sendMessage(tabId, {
        action: 'fillAttendance',
        data: {
          studentName: studentName,
          dayNumber: parseInt(record.날짜),
          attendanceType: 'absence', // 결석
          reasonType: reasonType
        }
      });
    });
  });
});
```

#### 출결 유형 및 사유 코드 매핑

| 출결 유형 | 사유 코드 | 사유 이름 |
|-----------|-----------|-----------|
| **결석 (absence)** | 01 | 질병♡ |
|  | 02 | 미인정♥ |
|  | 03 | 기타▲ |
|  | 04 | 출석인정△ |
| **지각 (late)** | 11 | 질병＃ |
|  | 12 | 미인정X |
|  | 13 | 기타≠ |
|  | 14 | 출석인정◁ |
| **조퇴 (earlyLeave)** | 21 | 질병@ |
|  | 22 | 미인정◎ |
|  | 23 | 기타★ |
|  | 24 | 출석인정☆ |
| **결과 (fieldTrip)** | 31 | 질병■ |
|  | 32 | 미인정□ |
|  | 33 | 기타◆ |
|  | 34 | 출석인정◇ |

#### 자동 입력 흐름

1. **데이터 로드**: Chrome Storage에서 `attendanceExportData` 읽기
2. **상태 매핑**: 추출된 상태 → 나이스 사유 코드 변환
   - `병결` → `01` (질병)
   - `법정전염병`, `법정감염병`, `체험학습` → `04` (출석인정)
3. **순차 입력**: 2초 간격으로 각 항목 입력
4. **진행 상황 표시**: `[1/5] 김규민 - 7일 입력 중...`
5. **완료 보고**: `✅ 완료! 성공: 5건, 실패: 0건`

---

## ⚠️ 주의사항

### DOM 구조 의존성

이 익스텐션은 나이스 시스템의 특정 HTML 구조에 의존합니다:

```html
<!-- 필수 요소 -->
<div class="calendar-day">           <!-- 날짜 컨테이너 -->
  <span class="day-number">7</span>  <!-- 날짜 -->
  <div class="special-status-names"> <!-- 상태 컨테이너 -->
    <span class="status-name">...</span> <!-- 학생 정보 -->
  </div>
</div>
```

**나이스 시스템 업데이트 시** DOM 구조가 변경되면 익스텐션이 작동하지 않을 수 있습니다.

### 색상 코드 의존성

RGB 값으로 상태를 구분하므로, 나이스 시스템에서 색상이 변경되면 상태 판별이 실패할 수 있습니다.

```javascript
// content.js에서 수정 필요
if (color.includes('59, 130, 246')) statusType = '병결';
```

### 데이터 정확성

- 추출된 데이터는 화면에 표시된 내용을 기반으로 합니다
- 스크롤로 숨겨진 날짜는 추출되지 않을 수 있습니다
- 반드시 **전체 캘린더가 보이는 상태**에서 추출하세요

---

## 🛠️ 개발자 가이드

### 데이터 추출 커스터마이징

**파일**: `content.js`
**함수**: `extractCalendarData()`

```javascript
// 새로운 상태 추가
let statusType = '기타';
if (color.includes('59, 130, 246')) {
  statusType = '병결';
} else if (color.includes('239, 68, 68')) {
  statusType = '법정전염병';
} else if (color.includes('139, 92, 246')) {
  statusType = '체험학습';
} else if (color.includes('34, 197, 94')) { // 초록색 추가
  statusType = '기타출석';
}
```

### 데이터 필드 추가

```javascript
studentData[studentName].push({
  날짜: dayNumber,
  상태: statusType,
  사유: reason || statusType,
  // 추가 필드
  년도: new Date().getFullYear(),
  월: new Date().getMonth() + 1,
  요일: getDayOfWeek(dayNumber) // 사용자 정의 함수
});
```

### 디버깅 팁

```javascript
// Console에서 실시간 확인
console.log('날짜:', dayNumber);
console.log('학생:', studentName);
console.log('색상:', color);
console.log('상태:', statusType);
```

---

## 📞 문의 및 버그 제보

- **GitHub Issues**: 버그 및 기능 요청
- **개발자 도구 Console**: 에러 로그 확인 필수
- **스크린샷 첨부**: DOM 구조 변경 관련 문제 시

---

## 📄 관련 파일

| 파일 | 설명 | 주요 함수 |
|------|------|-----------|
| `content.js` | 데이터 추출 및 DOM 조작 | `extractCalendarData()`, `autoExtractCalendarData()` |
| `popup.js` | UI 및 자동 입력 로직 | `startAutoBatchInput()` |
| `manifest.json` | 익스텐션 설정 | - |
| `README.md` | 사용 가이드 | - |

---

## 📊 데이터 흐름도

```
┌─────────────────┐
│ NEIS 캘린더 화면 │
└────────┬────────┘
         │
         │ extractCalendarData()
         ▼
┌─────────────────┐
│   DOM 파싱      │
│  - .calendar-day│
│  - .status-name │
└────────┬────────┘
         │
         │ 학생별 그룹화
         ▼
┌─────────────────────────┐
│ JavaScript 객체 생성    │
│ {                       │
│   "학생": [{날짜, 상태}]│
│ }                       │
└────────┬────────────────┘
         │
         │ chrome.storage.local.set()
         ▼
┌──────────────────────────┐
│ Chrome Local Storage    │
│ attendanceExportData    │
└────────┬─────────────────┘
         │
         │ 읽기/활용
         ▼
┌────────────────────────┐
│ - 콘솔 출력            │
│ - JSON 내보내기        │
│ - 자동 일괄 입력       │
└────────────────────────┘
```

---

## 📋 버전 정보

- **버전**: 1.0.0
- **마지막 업데이트**: 2024-12-16
- **지원 브라우저**: Chrome, Edge (Chromium 기반)
- **지원 사이트**: *.neis.go.kr

---

**작성**: AI Assistant
**목적**: 크롬 익스텐션 데이터 형식 문서화
