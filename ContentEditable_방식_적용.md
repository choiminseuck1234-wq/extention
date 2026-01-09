# ContentEditable 방식 적용

## 업데이트 일시
2025-12-16

## Playwright 실험을 통한 핵심 발견

### 문제 원인
프로그래밍 방식으로 DIV를 클릭(`click()`)해도 **INPUT 요소가 생성되지 않음**
- 기존 코드는 DIV 클릭 → INPUT 생성 대기 → INPUT 포커스 방식 사용
- 하지만 프로그래밍 클릭으로는 INPUT이 생성되지 않았음

### 해결 방법
**DIV를 직접 `contentEditable='true'`로 설정**
- INPUT 생성을 기다리지 않음
- DIV 자체를 편집 가능하게 만듦
- 이 방식으로 사용자가 바로 입력 가능

## Playwright 실험 과정

### 1. 진단 테스트
```javascript
window.testInputActivation()
```
결과:
- ✅ 팝업 발견
- ✅ DIV.cl-text 발견
- ❌ **INPUT이 생성되지 않았습니다** ← 핵심 발견!

### 2. ContentEditable 테스트
```javascript
divElement.contentEditable = 'true';
divElement.focus();
```
결과:
```json
{
  "divSet": true,
  "contentEditable": "true",
  "isContentEditable": true,
  "hasFocus": true
}
```

### 3. 텍스트 입력 테스트
```javascript
divElement.textContent = '테스트입력';
```
결과: ✅ 성공 - 텍스트가 DIV에 입력됨

## 코드 변경 사항

### 1. forceActivateInputField() 함수 - 완전 재작성

**이전 방식 (작동 안 함):**
```javascript
function forceActivateInputField(inputElement) {
  // 1. DIV 클릭
  simulateRealClick(inputElement);

  // 2. INPUT 생성 대기
  setTimeout(() => {
    const dynamicInput = document.querySelector('input.cl-text[aria-label*="비고"]');
    if (dynamicInput) {
      // 3. INPUT 포커스 및 키 이벤트 발생
      dynamicInput.focus();
      dynamicInput.dispatchEvent(new KeyboardEvent(...));
    }
  }, 50);
}
```
❌ 문제: INPUT이 생성되지 않음

**새로운 방식 (작동함):**
```javascript
function forceActivateInputField(divElement) {
  console.log('🔧 입력 필드 활성화 시작 (ContentEditable 방식)...\n');

  // 1. dialog가 포커스를 가져가지 못하도록 방지
  preventDialogFocus();

  // 2. DIV를 contentEditable로 설정 (핵심!)
  console.log('📝 DIV contentEditable 설정...');
  console.log('  현재 contentEditable:', divElement.contentEditable);

  divElement.contentEditable = 'true';

  console.log('  ✓ contentEditable = true 설정 완료');
  console.log('  새 contentEditable:', divElement.contentEditable);

  // 3. DIV에 포커스
  divElement.focus();
  console.log('  ✓ DIV에 포커스');

  // 4. 확인
  const isFocused = document.activeElement === divElement;
  console.log('  ✓ 포커스 확인:', isFocused ? '✅ 성공' : '❌ 실패');

  console.log('\n✅ ContentEditable 방식 활성화 완료!\n');
}
```
✅ 해결: DIV가 직접 편집 가능해짐

### 2. activateFirstNoteInputField() 함수 - 정보 출력 부분 수정

**이전:**
```javascript
console.log('📝 현재 값:', firstInput.value);
console.log('📝 readonly:', firstInput.hasAttribute('readonly'));
console.log('📝 disabled:', firstInput.hasAttribute('disabled'));
```
❌ 문제: DIV에는 `value` 속성이 없음

**수정:**
```javascript
const isDivElement = firstInput.tagName === 'DIV';
if (isDivElement) {
  console.log('📝 현재 값 (textContent):', firstInput.textContent || '(비어있음)');
  console.log('📝 contentEditable:', firstInput.contentEditable);
} else {
  console.log('📝 현재 값 (value):', firstInput.value);
  console.log('📝 readonly:', firstInput.hasAttribute('readonly'));
  console.log('📝 disabled:', firstInput.hasAttribute('disabled'));
}
```
✅ 해결: DIV와 INPUT을 구분하여 처리

### 3. 삭제된 코드

**삭제:**
- `simulateRealClick()` 함수는 더 이상 사용하지 않음 (필요 없음)
- INPUT 생성 대기 로직 (setTimeout으로 INPUT 찾기)
- 키보드 이벤트 발생 로직 (F2, Enter, Space)

**유지:**
- `preventDialogFocus()` 함수는 계속 사용 (dialog가 포커스를 가져가지 못하게)
- DIV 찾기 로직 (그리드 탐색)
- 편집 가능 테스트 로직 ("테스트" 추가/삭제)

## 작동 원리

### 기존 방식의 문제
```
1. DIV 찾기
2. DIV.click() ← 프로그래밍 클릭
3. INPUT 생성 대기 ← 생성 안 됨!
4. INPUT에 포커스 ← 실패
```

### 새로운 방식
```
1. DIV 찾기
2. DIV.contentEditable = 'true' ← 핵심!
3. DIV.focus()
4. ✅ 사용자가 바로 입력 가능
```

## 테스트 방법

1. Chrome 확장 프로그램 **재로드** (중요!)
   - chrome://extensions/ 페이지에서
   - "나이스 출결 자동 입력" 확장의 새로고침 버튼 클릭

2. NEIS 출결비고입력 팝업 열기

3. 확장 프로그램 팝업에서 "✏️ 첫 번째 비고 입력칸 활성화" 버튼 클릭

4. **F12 콘솔** 확인:
   ```
   🔧 입력 필드 활성화 시작 (ContentEditable 방식)...

   📝 DIV contentEditable 설정...
     현재 contentEditable: inherit
     ✓ contentEditable = true 설정 완료
     새 contentEditable: true
     ✓ DIV에 포커스
     ✓ 포커스 확인: ✅ 성공

   ✅ ContentEditable 방식 활성화 완료!
   ```

5. **키보드로 입력 테스트**
   - 커서가 깜박거리는지 확인
   - 바로 타이핑 가능한지 확인

## 기대 결과

### 성공 시:
- ✅ DIV에 **파란색 테두리** (포커스 표시)
- ✅ **커서 깜박임**
- ✅ 키보드 입력이 바로 들어감
- ✅ 콘솔에 "포커스 확인: ✅ 성공" 표시

### 여전히 실패한다면:
- F12 콘솔의 로그 전체를 캡처
- `contentEditable` 값 확인
- `activeElement` 확인

## 기술적 설명

### contentEditable 속성
- HTML5 표준 속성
- `contentEditable="true"`로 설정하면 해당 요소의 내용을 편집 가능
- DIV, SPAN 등 모든 요소에 적용 가능
- 브라우저가 자동으로 편집 UI 제공 (커서, 텍스트 선택 등)

### 왜 이 방식이 작동하는가?
- NEIS 그리드는 DIV를 기본 표시 요소로 사용
- 사용자가 클릭하면 (isTrusted=true 이벤트) INPUT을 동적 생성
- 하지만 프로그래밍 클릭 (isTrusted=false)으로는 INPUT이 생성되지 않음
- 해결: DIV 자체를 편집 가능하게 만들면 INPUT 없이도 편집 가능

## 파일 위치

수정된 파일:
- `C:\nice-extension\content.js`
  - 라인 3935-3966: `forceActivateInputField()` 함수 (재작성)
  - 라인 4068-4083: DIV/INPUT 구분 처리 (수정)

문서:
- `C:\nice-extension\ContentEditable_방식_적용.md` (이 파일)

## 다음 단계

이 방식으로도 입력이 안 된다면:
1. NEIS가 contentEditable 변경을 감지하고 되돌리는지 확인
2. DIV의 부모 요소에서 편집을 막는 요소가 있는지 확인
3. CSS 스타일 (pointer-events, user-select 등) 확인
