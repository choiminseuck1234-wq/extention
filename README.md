# 나이스 출결 자동 입력 Chrome Extension

나이스(NEIS) 출결 관리 시스템에서 출결 정보를 자동으로 입력해주는 Chrome 확장 프로그램입니다.

## 기능

- 학생 이름, 날짜, 출결 유형, 사유를 선택하여 자동 입력
- 출결 유형별 사유 자동 매핑
  - **결석**: 질병♡, 미인정♥, 기타▲, 출석인정△
  - **지각**: 질병＃, 미인정X, 기타≠, 출석인정◁
  - **조퇴**: 질병@, 미인정◎, 기타★, 출석인정☆
  - **결과**: 질병■, 미인정□, 기타◆, 출석인정◇
- 입력한 값 자동 저장 (다음 사용 시 자동 불러오기)
- 저장 버튼 자동 클릭

## 설치 방법

### 1. 아이콘 이미지 준비 (필수)

확장 프로그램을 로드하기 전에 아이콘 이미지를 추가해야 합니다.

다음 크기의 PNG 이미지를 준비하여 `nice-extension` 폴더에 저장하세요:
- `icon16.png` (16x16 픽셀)
- `icon48.png` (48x48 픽셀)
- `icon128.png` (128x128 픽셀)

온라인 도구를 사용하여 간단한 아이콘을 생성할 수 있습니다:
- https://www.favicon-generator.org/
- https://favicon.io/

또는 임시로 다음 명령어로 더미 이미지를 생성할 수 있습니다 (PowerShell):

```powershell
# PowerShell에서 실행
Add-Type -AssemblyName System.Drawing
$sizes = @(16, 48, 128)
foreach ($size in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.Clear([System.Drawing.Color]::Blue)
    $bmp.Save("C:\nice-extension\icon$size.png")
    $g.Dispose()
    $bmp.Dispose()
}
```

### 2. Chrome에서 확장 프로그램 로드

1. Chrome 브라우저를 열고 주소창에 `chrome://extensions/` 입력
2. 우측 상단의 **개발자 모드** 활성화
3. **압축해제된 확장 프로그램을 로드합니다** 클릭
4. `C:\nice-extension` 폴더 선택
5. 확장 프로그램이 로드되면 Chrome 툴바에 아이콘이 표시됩니다

## 사용 방법

1. 나이스(NEIS) 출결 관리 페이지 접속
2. Chrome 툴바에서 확장 프로그램 아이콘 클릭
3. 팝업 창에서 정보 입력:
   - **학생 이름**: 출결을 입력할 학생 이름 (예: 김서준)
   - **요일 번호**: 날짜 (1-31)
   - **출결 유형**: 결석, 지각, 조퇴, 결과 중 선택
   - **사유**: 출결 유형에 따른 사유 선택
4. **자동 입력** 버튼 클릭
5. (선택) **저장** 버튼을 클릭하여 나이스 시스템에 저장

## 주의사항

- 이 확장 프로그램은 `*.neis.go.kr` 도메인에서만 작동합니다.
- 나이스 시스템의 구조가 변경되면 정상적으로 작동하지 않을 수 있습니다.
- 실제 사용 전에 테스트 데이터로 먼저 테스트해보세요.
- DOM 구조에 따라 `content.js`의 셀렉터를 조정해야 할 수 있습니다.

## 파일 구조

```
nice-extension/
├── manifest.json       # 확장 프로그램 설정
├── popup.html         # 팝업 UI
├── popup.js           # 팝업 로직
├── popup.css          # 팝업 스타일
├── content.js         # 페이지 DOM 조작
├── icon16.png         # 16x16 아이콘
├── icon48.png         # 48x48 아이콘
├── icon128.png        # 128x128 아이콘
└── README.md          # 이 파일
```

## 문제 해결

### 확장 프로그램이 작동하지 않는 경우:

1. **Chrome 개발자 도구** (F12) 열기
2. **Console** 탭에서 에러 메시지 확인
3. `content.js`가 로드되었는지 확인
4. 나이스 페이지 새로고침 후 재시도

### DOM 구조가 다른 경우:

`content.js` 파일의 다음 함수들을 수정해야 할 수 있습니다:
- `findStudentRow()`: 학생 행 찾기 로직
- `findDayCell()`: 날짜 셀 찾기 로직
- `findRadioButton()`: 라디오 버튼 찾기 로직
- `findConfirmButton()`: 확인 버튼 찾기 로직

## 라이선스

MIT License

## 개발자

크롬 익스텐션 자동 생성 도구로 제작되었습니다.
