// 출결 유형별 사유 매핑
const reasonMapping = {
  absence: {
    '01': '질병♡',
    '02': '미인정♥',
    '03': '기타▲',
    '04': '출석인정△'
  },
  late: {
    '11': '질병＃',
    '12': '미인정X',
    '13': '기타≠',
    '14': '출석인정◁'
  },
  earlyLeave: {
    '21': '질병@',
    '22': '미인정◎',
    '23': '기타★',
    '24': '출석인정☆'
  },
  fieldTrip: {
    '31': '질병■',
    '32': '미인정□',
    '33': '기타◆',
    '34': '출석인정◇'
  }
};

// DOM 요소
const studentNameInput = document.getElementById('studentName');
const dayNumberInput = document.getElementById('dayNumber');
const attendanceTypeSelect = document.getElementById('attendanceType');
const reasonTypeSelect = document.getElementById('reasonType');
const prepareBtn = document.getElementById('prepareBtn');
const fillBtn = document.getElementById('fillBtn');
const saveBtn = document.getElementById('saveBtn');
const debugBtn = document.getElementById('debugBtn');
const printDataBtn = document.getElementById('printDataBtn');
const clickNoteRegisterBtn = document.getElementById('clickNoteRegisterBtn');
const printNoteDataBtn = document.getElementById('printNoteDataBtn');
const checkMatchingBtn = document.getElementById('checkMatchingBtn');
const findDataSourceBtn = document.getElementById('findDataSourceBtn');
const zoomOutBtn = document.getElementById('zoomOutBtn');
const zoomInBtn = document.getElementById('zoomInBtn');
const zoomResetBtn = document.getElementById('zoomResetBtn');
const statusMessage = document.getElementById('statusMessage');

// 출결 유형 변경 시 사유 옵션 업데이트 (제거된 입력 필드 - null 체크)
if (attendanceTypeSelect && reasonTypeSelect) {
  attendanceTypeSelect.addEventListener('change', () => {
  const selectedType = attendanceTypeSelect.value;
  reasonTypeSelect.innerHTML = '<option value="">사유를 선택하세요</option>';

  if (selectedType && reasonMapping[selectedType]) {
    Object.entries(reasonMapping[selectedType]).forEach(([value, label]) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      reasonTypeSelect.appendChild(option);
    });
    reasonTypeSelect.disabled = false;
  } else {
    reasonTypeSelect.disabled = true;
  }
  });
}

// 상태 메시지 표시
function showStatus(message, type = 'info') {
  statusMessage.textContent = message;
  statusMessage.className = `status-message ${type}`;
  setTimeout(() => {
    statusMessage.className = 'status-message';
  }, 3000);
}

// 자동일괄입력 함수
async function startAutoBatchInput(tab, onComplete) {
  try {
    showStatus('Chrome LocalStorage에서 데이터를 읽는 중...', 'info');

    // Chrome LocalStorage에서 데이터 읽기
    chrome.storage.local.get(['attendanceExportData'], async (result) => {
      if (chrome.runtime.lastError) {
        showStatus('데이터 읽기 오류: ' + chrome.runtime.lastError.message, 'error');
        if (onComplete) onComplete();
        return;
      }

      const exportData = result.attendanceExportData;

      if (!exportData || !exportData.data) {
        showStatus('저장된 데이터가 없습니다. 먼저 데이터를 추출하세요.', 'error');
        if (onComplete) onComplete();
        return;
      }

      const studentData = exportData.data;
      const studentNames = Object.keys(studentData);

      if (studentNames.length === 0) {
        showStatus('입력할 데이터가 없습니다.', 'error');
        if (onComplete) onComplete();
        return;
      }

      // 모든 항목을 배열로 변환
      const allItems = [];
      studentNames.forEach(studentName => {
        const records = studentData[studentName];
        records.forEach(record => {
          allItems.push({
            studentName,
            dayNumber: parseInt(record.날짜),
            상태: record.상태,
            사유: record.사유
          });
        });
      });

      showStatus(`총 ${allItems.length}개 항목을 순차적으로 입력합니다...`, 'info');
      console.log('===== 자동 일괄 입력 시작 (준비하기 버튼) =====');
      console.log(`총 항목 수: ${allItems.length}`);
      console.log('항목 목록:', allItems);

      // 순차 실행 함수
      let currentIndex = 0;
      let successCount = 0;
      let failCount = 0;

      const processNext = () => {
        if (currentIndex >= allItems.length) {
          // 모든 항목 처리 완료
          showStatus(`✅ 완료! 성공: ${successCount}건, 실패: ${failCount}건`, 'success');
          console.log('===== 자동 일괄 입력 완료 =====');
          console.log(`성공: ${successCount}건, 실패: ${failCount}건`);

          // 완료 콜백 호출
          if (onComplete) onComplete();
          return;
        }

        const item = allItems[currentIndex];
        const progress = `[${currentIndex + 1}/${allItems.length}]`;

        console.log(`\n${progress} 처리 중: ${item.studentName} - ${item.dayNumber}일 (${item.상태})`);
        showStatus(`${progress} ${item.studentName} - ${item.dayNumber}일 입력 중...`, 'info');

        // 상태에 따라 reasonType 결정
        let reasonType;
        let attendanceType;

        if (item.상태 === '체험학습' || item.상태 === '법정감염병' || item.상태 === '법정전염병') {
          // 출석인정 (04, 14, 24, 34 중 하나)
          // 일단 결석의 출석인정인 04를 사용
          reasonType = '04';
          attendanceType = 'absence'; // 결석
        } else {
          // 질병 (01, 11, 21, 31 중 하나)
          // 일단 결석의 질병인 01을 사용
          reasonType = '01';
          attendanceType = 'absence'; // 결석
        }

        console.log(`  reasonType: ${reasonType} (${item.상태})`);
        console.log(`  attendanceType: ${attendanceType}`);

        // content.js에 메시지 전송
        chrome.tabs.sendMessage(
          tab.id,
          {
            action: 'fillAttendance',
            data: {
              studentName: item.studentName,
              dayNumber: item.dayNumber,
              attendanceType: attendanceType,
              reasonType: reasonType
            }
          },
          (response) => {
            if (chrome.runtime.lastError) {
              console.error(`${progress} 오류:`, chrome.runtime.lastError);
              failCount++;
            } else if (response && response.success) {
              console.log(`${progress} 성공:`, response.message);
              successCount++;
            } else {
              console.log(`${progress} 실패:`, response?.message || '알 수 없는 오류');
              failCount++;
            }

            // 다음 항목 처리 (2초 대기 후)
            currentIndex++;
            setTimeout(processNext, 2000);
          }
        );
      };

      // 첫 항목부터 시작
      processNext();
    });

  } catch (error) {
    console.error('자동 일괄 입력 오류:', error);
    showStatus('오류가 발생했습니다: ' + error.message, 'error');
    if (onComplete) onComplete();
  }
}

// 준비하기 + 자동 일괄 입력 + 비고등록 버튼 클릭 통합 (통합 기능)
prepareBtn.addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // URL 확인
    if (!tab.url || !tab.url.includes('neis.go.kr')) {
      showStatus('나이스(neis.go.kr) 페이지에서 실행해주세요.', 'error');
      return;
    }

    // content script 주입 시도 (없으면)
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });
      // 주입 후 약간의 대기 시간
      await new Promise(resolve => setTimeout(resolve, 200));
    } catch (injectError) {
      // 이미 주입되어 있으면 무시
      console.log('Content script already injected or injection failed:', injectError);
    }

    // ⭐ SUCCESS 변수 선언
    let SUCCESS = false;

    console.log('========================================');
    console.log('🚀 준비하기 + 자동 일괄 입력 + 창키우기 + 비고등록 + 입력칸 활성화 통합 실행 시작');
    console.log('========================================');
    console.log('1단계: 준비하기 ("연속입력(결석)" 라디오 버튼 클릭)');
    console.log('2단계: 창 줄이기 4회');
    console.log('3단계: 자동 일괄 입력 실행');
    console.log('4단계: SUCCESS 변수 확인 + 4초 대기 (DOM 안정화)');
    console.log('4.5단계: 창 키우기 4회');
    console.log('4.6단계: 3초 대기');
    console.log('5단계: 비고등록 버튼 클릭');
    console.log('6단계: 5초 대기 (다이얼로그 완전 로딩 대기)');
    console.log('7단계: 첫번째 비고 입력칸 활성화 (contentEditable 방식)');
    console.log('8단계: 비고 값 자동 입력 (checkDataMatching)');
    console.log('========================================');
    console.log('📊 초기 SUCCESS 변수:', SUCCESS);
    console.log('========================================\n');

    // 1단계: 준비하기 - "연속입력(결석)" 라디오 버튼 클릭
    chrome.tabs.sendMessage(
      tab.id,
      { action: 'prepareAttendance' },
      (response) => {
        if (chrome.runtime.lastError) {
          console.error('Message error:', chrome.runtime.lastError);
          showStatus('페이지와 통신할 수 없습니다. 페이지를 새로고침하고 다시 시도해주세요.', 'error');
          return;
        }

        if (response && response.success) {
          showStatus('✅ 1단계: 준비 완료! "연속입력(결석)" 선택됨\n2단계: 창 줄이기 4회 실행 중...', 'success');
          console.log('✅ 1단계 완료: "연속입력(결석)" 라디오 버튼 클릭됨\n');

          // 2단계: 창줄이기 4번 실행
          let zoomCount = 0;
          const zoomOut4Times = () => {
            if (zoomCount >= 4) {
              showStatus('✅ 2단계: 창 줄이기 4회 완료!\n3단계: 자동 일괄 입력 시작...', 'success');
              console.log('✅ 2단계 완료: 창 줄이기 4회 완료\n');
              console.log('🔄 3단계 시작: 자동 일괄 입력 실행 중...\n');

              // 3단계: 자동일괄입력 시작 (완료 콜백 포함)
              startAutoBatchInput(tab, () => {
                // ⭐⭐⭐ 자동일괄입력 완료 시 SUCCESS 변수에 true 저장
                SUCCESS = true;

                showStatus('✅ 3단계: 자동 일괄 입력 완료!\n⭐ SUCCESS 변수 저장됨!', 'success');
                console.log('========================================');
                console.log('✅✅✅ 3단계 완료: 자동 일괄 입력 완료! ✅✅✅');
                console.log('  ⭐⭐⭐ SUCCESS =', SUCCESS, '(TRUE로 설정됨)');
                console.log('========================================');
                console.log('📊 SUCCESS 변수 확인 중...');
                console.log('  현재 SUCCESS 값:', SUCCESS);
                console.log('========================================\n');

                // ⭐ SUCCESS 확인
                if (!SUCCESS) {
                  console.error('❌❌❌ SUCCESS가 설정되지 않음! 다음 단계 실행 중단');
                  showStatus('❌ 오류: SUCCESS가 확인되지 않았습니다.', 'error');
                  return;
                }

                console.log('✅ SUCCESS 확인 완료! 비고등록 버튼 클릭 준비...\n');
                showStatus('✅ SUCCESS 확인됨! 4초 후 비고등록 버튼 클릭... (DOM 안정화 대기)', 'success');
                console.log('========================================');
                console.log('⏰ 4단계: 4초 대기 중... (DOM 안정화)');
                console.log('  SUCCESS 재확인:', SUCCESS, '✅');
                console.log('========================================\n');

                // 4단계: 4초 대기 (DOM 안정화를 위해 2초→4초로 증가)
                setTimeout(() => {
                  console.log('\n========================================');
                  console.log('🔄 4.5단계 시작: 창 키우기 4회');
                  console.log('========================================');
                  showStatus('4.5단계: 창 키우기 4회 실행 중...', 'info');

                  // 5단계 실행 함수 정의 (비고등록 버튼 클릭)
                  const executeNoteRegisterStep = () => {
                    chrome.tabs.sendMessage(
                      tab.id,
                      { action: 'clickNoteRegisterButton' },
                      (noteResponse) => {
                        if (chrome.runtime.lastError) {
                          console.error('❌ 비고등록 버튼 클릭 통신 오류:', chrome.runtime.lastError);
                          showStatus('비고등록 버튼 클릭 실패', 'error');
                          return;
                        }

                        if (!noteResponse) {
                          console.error('❌ 비고등록 버튼 클릭 응답 없음');
                          showStatus('비고등록 버튼 클릭 응답이 없습니다.', 'error');
                          return;
                        }

                        if (noteResponse.success) {
                          showStatus('✅ 5단계: 비고등록 버튼 클릭 완료!\n⏰ 5초 후 입력칸 활성화... (다이얼로그 로딩 대기)', 'success');
                          console.log('========================================');
                          console.log('✅✅✅ 5단계 완료: 비고등록 버튼 클릭 성공! ✅✅✅');
                          console.log('  비고등록 버튼이 클릭되었습니다!');
                          console.log('========================================');
                          console.log('⏰ 6단계: 5초 대기 후 첫번째 비고 입력칸 활성화... (다이얼로그 완전 로딩 대기)');
                          console.log('========================================\n');

                          // 6단계: 5초 대기 후 첫번째 비고 입력칸 활성화 (다이얼로그 완전 로딩을 위해 3초→5초로 증가)
                          setTimeout(() => {
                            console.log('\n========================================');
                            console.log('🔄 6단계 시작: 첫번째 비고 입력칸 활성화');
                            console.log('========================================');
                            showStatus('6단계: 첫번째 비고 입력칸 활성화 중...', 'info');

                            chrome.tabs.sendMessage(
                              tab.id,
                              { action: 'activateFirstNoteInput' },
                              (activateResponse) => {
                                if (chrome.runtime.lastError) {
                                  console.error('❌ 입력칸 활성화 통신 오류:', chrome.runtime.lastError);
                                  showStatus('입력칸 활성화 실패', 'error');
                                  return;
                                }

                                if (!activateResponse) {
                                  console.error('❌ 입력칸 활성화 응답 없음');
                                  showStatus('입력칸 활성화 응답이 없습니다.', 'error');
                                  return;
                                }

                                if (activateResponse.success) {
                                  showStatus('✅ 7단계: 비고 입력칸 활성화 완료!\n8단계: 비고 값 자동 입력 시작...', 'success');
                                  console.log('========================================');
                                  console.log('✅✅✅✅ 7단계 완료: 첫번째 비고 입력칸 활성화 성공! ✅✅✅✅');
                                  console.log('  입력칸이 활성화되었습니다!');
                                  console.log('  방법:', activateResponse.method);
                                  console.log('  포커스:', activateResponse.isActiveElement ? '✅ 성공' : '❌ 실패');
                                  console.log('========================================');
                                  console.log('🔄 8단계 시작: 비고 값 자동 입력 (checkDataMatching)...');
                                  console.log('========================================\n');

                                  // 0.5초 대기 후 8단계 실행
                                  setTimeout(() => {
                                    // 8단계: 데이터 매칭 및 비고 값 입력
                                    chrome.tabs.sendMessage(
                                      tab.id,
                                      { action: 'checkDataMatching' },
                                      (matchResponse) => {
                                        if (chrome.runtime.lastError) {
                                          console.error('❌ 데이터 매칭 확인 오류:', chrome.runtime.lastError);
                                          showStatus('비고 값 입력 실패', 'error');
                                          return;
                                        }

                                        if (matchResponse && matchResponse.success) {
                                          showStatus('✅✅✅ 모든 단계 완료!\n(준비 → 자동입력 → 창키우기 → 비고등록 → 입력칸활성화 → 비고값입력)', 'success');
                                          console.log('========================================');
                                          console.log('🎉🎉🎉 모든 단계 완료! 🎉🎉🎉');
                                          console.log('========================================');
                                          console.log('📊 최종 완료 상태:');
                                          console.log('  1단계 (준비하기): ✅');
                                          console.log('  2단계 (창 줄이기 4회): ✅');
                                          console.log('  3단계 (자동 일괄 입력): ✅');
                                          console.log('  ⭐ SUCCESS 변수:', SUCCESS, '✅');
                                          console.log('  4단계 (4초 대기 - DOM 안정화): ✅');
                                          console.log('  4.5단계 (창 키우기 4회): ✅');
                                          console.log('  4.6단계 (3초 대기): ✅');
                                          console.log('  5단계 (비고등록 버튼 클릭): ✅');
                                          console.log('  6단계 (5초 대기 - 다이얼로그 로딩): ✅');
                                          console.log('  7단계 (첫번째 비고 입력칸 활성화): ✅');
                                          console.log('  8단계 (비고 값 자동 입력): ✅');
                                          console.log('========================================\n');
                                        } else {
                                          showStatus('비고 값 입력 실패: ' + (matchResponse?.message || '알 수 없는 오류'), 'error');
                                          console.error('비고 값 입력 실패:', matchResponse);
                                        }
                                      }
                                    );
                                  }, 500); // 0.5초 대기
                                } else {
                                  console.error('❌ 입력칸 활성화 실패:', activateResponse);
                                  showStatus('입력칸 활성화 실패: ' + (activateResponse?.message || '알 수 없는 오류'), 'error');
                                }
                              }
                            );
                          }, 5000); // 5초 대기 (다이얼로그 완전 로딩 대기)

                        } else {
                          console.error('❌ 비고등록 버튼 클릭 실패:', noteResponse);
                          showStatus('비고등록 버튼 클릭 실패: ' + (noteResponse?.message || '알 수 없는 오류'), 'error');
                        }
                      }
                    );
                  };

                  // 4.5단계: 창 키우기 4번 실행
                  let zoomInCount = 0;
                  const zoomIn4Times = () => {
                    if (zoomInCount >= 4) {
                      showStatus('✅ 4.5단계: 창 키우기 4회 완료!\n⏰ 3초 대기 후 비고등록 버튼 클릭...', 'success');
                      console.log('✅ 4.5단계 완료: 창 키우기 4회 완료\n');
                      console.log('⏰ 4.6단계: 3초 대기 중...\n');

                      // 4.6단계: 3초 대기 후 5단계 실행
                      setTimeout(() => {
                        console.log('\n========================================');
                        console.log('🔄 5단계 시작: 비고등록 버튼 클릭');
                        console.log('  SUCCESS 최종 확인:', SUCCESS, '✅');
                        console.log('========================================');
                        showStatus('5단계: 비고등록 버튼 클릭 중...', 'info');

                        // 5단계: 비고등록 버튼 클릭
                        executeNoteRegisterStep();
                      }, 3000); // 3초 대기
                      return;
                    }

                    chrome.tabs.getZoom(tab.id, (currentZoom) => {
                      const newZoom = Math.min(5, currentZoom + 0.1); // 최대 500%
                      chrome.tabs.setZoom(tab.id, newZoom, () => {
                        if (chrome.runtime.lastError) {
                          console.error('Zoom 조절 실패:', chrome.runtime.lastError);
                          return;
                        }
                        zoomInCount++;
                        console.log(`창 키우기 ${zoomInCount}/4 완료 (${Math.round(newZoom * 100)}%)`);
                        // 다음 줌 실행
                        setTimeout(zoomIn4Times, 100);
                      });
                    });
                  };

                  // 창 키우기 시작
                  zoomIn4Times();
                }, 4000); // 4초 대기 (DOM 안정화)
              });
              return;
            }

            chrome.tabs.getZoom(tab.id, (currentZoom) => {
              const newZoom = Math.max(0.25, currentZoom - 0.1);
              chrome.tabs.setZoom(tab.id, newZoom, () => {
                if (chrome.runtime.lastError) {
                  console.error('Zoom 조절 실패:', chrome.runtime.lastError);
                  return;
                }
                zoomCount++;
                console.log(`창 줄이기 ${zoomCount}/4 완료 (${Math.round(newZoom * 100)}%)`);
                // 다음 줌 실행
                setTimeout(zoomOut4Times, 100);
              });
            });
          };

          // 창줄이기 시작
          zoomOut4Times();
        } else {
          showStatus(response?.message || '준비에 실패했습니다', 'error');
        }
      }
    );
  } catch (error) {
    console.error('Error:', error);
    showStatus('오류가 발생했습니다: ' + error.message, 'error');
  }
});

// 자동 입력 버튼 클릭 (제거된 버튼 - null 체크)
if (fillBtn) fillBtn.addEventListener('click', async () => {
  const studentName = studentNameInput.value.trim();
  const dayNumber = dayNumberInput.value;
  const attendanceType = attendanceTypeSelect.value;
  const reasonType = reasonTypeSelect.value;

  // 유효성 검사
  if (!studentName) {
    showStatus('학생 이름을 입력하세요', 'error');
    return;
  }

  if (!dayNumber || dayNumber < 1 || dayNumber > 31) {
    showStatus('올바른 날짜를 입력하세요 (1-31)', 'error');
    return;
  }

  if (!attendanceType) {
    showStatus('출결 유형을 선택하세요', 'error');
    return;
  }

  if (!reasonType) {
    showStatus('사유를 선택하세요', 'error');
    return;
  }

  // 현재 탭에 메시지 전송
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // URL 확인
    if (!tab.url || !tab.url.includes('neis.go.kr')) {
      showStatus('나이스(neis.go.kr) 페이지에서 실행해주세요.', 'error');
      return;
    }

    // content script 주입 시도 (없으면)
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });
      // 주입 후 약간의 대기 시간
      await new Promise(resolve => setTimeout(resolve, 200));
    } catch (injectError) {
      // 이미 주입되어 있으면 무시
      console.log('Content script already injected or injection failed:', injectError);
    }

    chrome.tabs.sendMessage(
      tab.id,
      {
        action: 'fillAttendance',
        data: {
          studentName,
          dayNumber: parseInt(dayNumber),
          attendanceType,
          reasonType
        }
      },
      (response) => {
        if (chrome.runtime.lastError) {
          console.error('Message error:', chrome.runtime.lastError);
          showStatus('페이지와 통신할 수 없습니다. 페이지를 새로고침하고 다시 시도해주세요.', 'error');
          return;
        }

        if (response && response.success) {
          showStatus('셀을 클릭했습니다! 팝업이 열렸는지 확인하세요.', 'success');
        } else {
          showStatus(response?.message || '입력에 실패했습니다', 'error');
        }
      }
    );
  } catch (error) {
    console.error('Error:', error);
    showStatus('오류가 발생했습니다: ' + error.message, 'error');
  }
});

// 구조 분석 버튼 클릭 (제거된 버튼 - null 체크)
if (debugBtn) debugBtn.addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    chrome.tabs.sendMessage(
      tab.id,
      { action: 'analyzeStructure' },
      (response) => {
        if (chrome.runtime.lastError) {
          showStatus('페이지와 통신할 수 없습니다. 나이스 페이지에서 실행하세요.', 'error');
          return;
        }

        if (response && response.success) {
          showStatus('구조 분석 완료! 콘솔(F12)을 확인하세요.', 'success');
        } else {
          showStatus(response?.message || '분석에 실패했습니다', 'error');
        }
      }
    );
  } catch (error) {
    showStatus('오류가 발생했습니다: ' + error.message, 'error');
  }
});

// 비고등록 버튼 클릭 (+ 첫 번째 비고 입력칸 활성화 + 데이터 매칭 확인) (제거된 버튼 - null 체크)
if (clickNoteRegisterBtn) clickNoteRegisterBtn.addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // URL 확인
    if (!tab.url || !tab.url.includes('neis.go.kr')) {
      showStatus('나이스(neis.go.kr) 페이지에서 실행해주세요.', 'error');
      return;
    }

    // content script 주입 시도 (없으면)
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });
      await new Promise(resolve => setTimeout(resolve, 200));
    } catch (injectError) {
      console.log('Content script already injected or injection failed:', injectError);
    }

    // 1단계: 비고등록 버튼 클릭
    console.log('========================================');
    console.log('🔄 1단계: 비고등록 버튼 클릭');
    console.log('========================================');

    chrome.tabs.sendMessage(
      tab.id,
      { action: 'clickNoteRegisterButton' },
      (response) => {
        if (chrome.runtime.lastError) {
          showStatus('페이지와 통신할 수 없습니다. 페이지를 새로고침하고 다시 시도해주세요.', 'error');
          return;
        }

        if (response && response.success) {
          showStatus('✅ 1단계: 비고등록 버튼 클릭 완료! 팝업이 열릴 때까지 1초 대기 중...', 'success');
          console.log('✅ 비고등록 버튼 클릭 완료!');
          console.log('⏰ 팝업이 열릴 때까지 1초 대기 중...');

          // 1초 대기 후 2단계 실행 (팝업이 열릴 시간)
          setTimeout(() => {
            // 2단계: 첫 번째 비고 입력칸 활성화
            console.log('\n========================================');
            console.log('🔄 2단계: 첫 번째 비고 입력칸 활성화');
            console.log('========================================');
            showStatus('2단계: 첫 번째 비고 입력칸 활성화 중...', 'info');

            chrome.tabs.sendMessage(
              tab.id,
              { action: 'activateFirstNoteInput' },
              (activateResponse) => {
                if (chrome.runtime.lastError) {
                  showStatus('비고 입력칸 활성화 실패', 'error');
                  console.error('비고 입력칸 활성화 오류:', chrome.runtime.lastError);
                  return;
                }

                if (activateResponse && activateResponse.success) {
                  const details = [
                    `방법: ${activateResponse.method}`,
                    `포커스: ${activateResponse.isActiveElement ? '✅' : '❌'}`,
                    `readonly: ${activateResponse.readonly ? 'Yes' : 'No'}`,
                    `disabled: ${activateResponse.disabled ? 'Yes' : 'No'}`
                  ].join(', ');

                  showStatus(`✅ 2단계: 비고 입력칸 활성화 완료!\n${details}`, 'success');
                  console.log('========================================');
                  console.log('📊 활성화 결과 상세:');
                  console.log('========================================');
                  console.log('성공:', activateResponse.success);
                  console.log('메시지:', activateResponse.message);
                  console.log('방법:', activateResponse.method);
                  console.log('data-ndid:', activateResponse.dataNdid);
                  console.log('현재 값:', activateResponse.value);
                  console.log('activeElement 확인:', activateResponse.isActiveElement);
                  console.log('readonly:', activateResponse.readonly);
                  console.log('disabled:', activateResponse.disabled);
                  console.log('========================================\n');

                  if (activateResponse.isActiveElement) {
                    console.log('✅ 입력 필드가 성공적으로 포커스되었습니다!');
                    console.log('💡 이제 키보드로 입력을 시도해보세요.');
                  } else {
                    console.warn('⚠️ 포커스는 실패했지만 다른 활성화 작업은 완료되었습니다.');
                  }

                  // 0.5초 대기 후 3단계 실행
                  setTimeout(() => {
                    // 3단계: 데이터 매칭 확인(디버깅)
                    console.log('\n========================================');
                    console.log('🔄 3단계: 데이터 매칭 확인(디버깅)');
                    console.log('========================================');
                    showStatus('3단계: 데이터 매칭 확인 중...', 'info');

                    chrome.tabs.sendMessage(
                      tab.id,
                      { action: 'checkDataMatching' },
                      (matchResponse) => {
                        if (chrome.runtime.lastError) {
                          console.error('데이터 매칭 확인 오류:', chrome.runtime.lastError);
                          showStatus('데이터 매칭 확인 실패', 'error');
                          return;
                        }

                        if (matchResponse && matchResponse.success) {
                          showStatus('✅ 모든 단계 완료! (비고등록 클릭 → 입력칸 활성화 → 데이터 매칭 확인)\n콘솔(F12)을 확인하세요.', 'success');
                          console.log('========================================');
                          console.log('✅ 모든 단계 완료!');
                          console.log('  1. 비고등록 버튼 클릭 ✅');
                          console.log('  2. 첫 번째 비고 입력칸 활성화 ✅');
                          console.log('  3. 데이터 매칭 확인 ✅');
                          console.log('========================================\n');
                        } else {
                          showStatus('데이터 매칭 확인 실패: ' + (matchResponse?.message || '알 수 없는 오류'), 'error');
                        }
                      }
                    );
                  }, 500); // 0.5초 대기

                } else {
                  showStatus('비고 입력칸 활성화 실패: ' + (activateResponse?.message || '알 수 없는 오류'), 'error');
                  console.error('활성화 실패:', activateResponse);
                }
              }
            );
          }, 1000); // 1초 대기 (팝업이 열릴 시간)

        } else {
          showStatus(response?.message || '비고등록 버튼을 찾을 수 없습니다', 'error');
        }
      }
    );
  } catch (error) {
    showStatus('오류가 발생했습니다: ' + error.message, 'error');
  }
});

// 첫 번째 비고 입력칸 활성화 버튼 클릭 (제거된 버튼 - null 체크)
const activateFirstNoteBtn = document.getElementById('activateFirstNoteBtn');
if (activateFirstNoteBtn) {
  activateFirstNoteBtn.addEventListener('click', async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      // URL 확인
      if (!tab.url || !tab.url.includes('neis.go.kr')) {
        showStatus('나이스(neis.go.kr) 페이지에서 실행해주세요.', 'error');
        return;
      }

      // content script 주입 시도 (없으면)
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content.js']
        });
        await new Promise(resolve => setTimeout(resolve, 200));
      } catch (injectError) {
        console.log('Content script already injected or injection failed:', injectError);
      }

      chrome.tabs.sendMessage(
        tab.id,
        { action: 'activateFirstNoteInput' },
        (response) => {
          if (chrome.runtime.lastError) {
            showStatus('페이지와 통신할 수 없습니다. 페이지를 새로고침하고 다시 시도해주세요.', 'error');
            return;
          }

          if (response && response.success) {
            const details = [
              `방법: ${response.method}`,
              `포커스: ${response.isActiveElement ? '✅' : '❌'}`,
              `readonly: ${response.readonly ? 'Yes' : 'No'}`,
              `disabled: ${response.disabled ? 'Yes' : 'No'}`
            ].join(', ');

            showStatus(`✅ ${response.message}\n${details}`, 'success');
            console.log('========================================');
            console.log('📊 활성화 결과 상세:');
            console.log('========================================');
            console.log('성공:', response.success);
            console.log('메시지:', response.message);
            console.log('방법:', response.method);
            console.log('data-ndid:', response.dataNdid);
            console.log('현재 값:', response.value);
            console.log('activeElement 확인:', response.isActiveElement);
            console.log('readonly:', response.readonly);
            console.log('disabled:', response.disabled);
            console.log('========================================\n');

            if (response.isActiveElement) {
              console.log('✅ 입력 필드가 성공적으로 포커스되었습니다!');
              console.log('💡 이제 키보드로 입력을 시도해보세요.');
            } else {
              console.warn('⚠️ 포커스는 실패했지만 다른 활성화 작업은 완료되었습니다.');
            }

            // 활성화 완료 후 데이터 매칭 확인(디버깅) 자동 실행
            console.log('\n🔄 데이터 매칭 확인(디버깅) 자동 실행 중...\n');
            showStatus('비고 활성화 완료! 데이터 매칭 확인 중...', 'info');

            setTimeout(() => {
              chrome.tabs.sendMessage(
                tab.id,
                { action: 'checkDataMatching' },
                (matchResponse) => {
                  if (chrome.runtime.lastError) {
                    console.error('데이터 매칭 확인 오류:', chrome.runtime.lastError);
                    showStatus('데이터 매칭 확인 실패', 'error');
                    return;
                  }

                  if (matchResponse && matchResponse.success) {
                    showStatus('✅ 비고 활성화 & 데이터 매칭 확인 완료! 콘솔(F12)을 확인하세요.', 'success');
                    console.log('✅ 데이터 매칭 확인 완료!');
                  } else {
                    showStatus('데이터 매칭 확인 실패: ' + (matchResponse?.message || '알 수 없는 오류'), 'error');
                  }
                }
              );
            }, 500); // 0.5초 대기 후 실행

          } else {
            showStatus(response?.message || '첫 번째 비고 입력칸을 찾을 수 없습니다', 'error');
            console.error('활성화 실패:', response);
          }
        }
      );
    } catch (error) {
      showStatus('오류가 발생했습니다: ' + error.message, 'error');
    }
  });
}

// 비고 데이터 출력 버튼 클릭 (제거된 버튼 - null 체크)
if (printNoteDataBtn) printNoteDataBtn.addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // URL 확인
    if (!tab.url || !tab.url.includes('neis.go.kr')) {
      showStatus('나이스(neis.go.kr) 페이지에서 실행해주세요.', 'error');
      return;
    }

    // content script 주입 시도 (없으면)
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });
      await new Promise(resolve => setTimeout(resolve, 200));
    } catch (injectError) {
      console.log('Content script already injected or injection failed:', injectError);
    }

    chrome.tabs.sendMessage(
      tab.id,
      { action: 'printNoteData' },
      (response) => {
        if (chrome.runtime.lastError) {
          showStatus('페이지와 통신할 수 없습니다. 페이지를 새로고침하고 다시 시도해주세요.', 'error');
          return;
        }

        if (response && response.success) {
          showStatus('비고 데이터를 콘솔에 출력했습니다! (F12로 확인)', 'success');
        } else {
          showStatus(response?.message || '비고 데이터를 출력할 수 없습니다', 'error');
        }
      }
    );
  } catch (error) {
    showStatus('오류가 발생했습니다: ' + error.message, 'error');
  }
});

// 데이터 매칭 확인 버튼 클릭 (디버깅) (제거된 버튼 - null 체크)
if (checkMatchingBtn) checkMatchingBtn.addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // URL 확인
    if (!tab.url || !tab.url.includes('neis.go.kr')) {
      showStatus('나이스(neis.go.kr) 페이지에서 실행해주세요.', 'error');
      return;
    }

    // content script 주입 시도 (없으면)
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });
      await new Promise(resolve => setTimeout(resolve, 200));
    } catch (injectError) {
      console.log('Content script already injected or injection failed:', injectError);
    }

    chrome.tabs.sendMessage(
      tab.id,
      { action: 'checkDataMatching' },
      (response) => {
        if (chrome.runtime.lastError) {
          showStatus('페이지와 통신할 수 없습니다. 페이지를 새로고침하고 다시 시도해주세요.', 'error');
          return;
        }

        if (response && response.success) {
          showStatus('데이터 매칭 확인 완료! 콘솔(F12)을 확인하세요.', 'success');
        } else {
          showStatus(response?.message || '데이터 매칭을 확인할 수 없습니다', 'error');
        }
      }
    );
  } catch (error) {
    showStatus('오류가 발생했습니다: ' + error.message, 'error');
  }
});

// 저장 버튼 클릭 (제거된 버튼 - null 체크)
if (saveBtn) saveBtn.addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    chrome.tabs.sendMessage(
      tab.id,
      { action: 'saveAttendance' },
      (response) => {
        if (chrome.runtime.lastError) {
          showStatus('페이지와 통신할 수 없습니다.', 'error');
          return;
        }

        if (response && response.success) {
          showStatus('저장되었습니다!', 'success');
        } else {
          showStatus(response?.message || '저장에 실패했습니다', 'error');
        }
      }
    );
  } catch (error) {
    showStatus('오류가 발생했습니다: ' + error.message, 'error');
  }
});

// 데이터 출력 버튼 클릭
printDataBtn.addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // URL 확인 - chrome://, edge://, about:// 등의 특수 URL은 불가능
    if (!tab.url ||
        tab.url.startsWith('chrome://') ||
        tab.url.startsWith('chrome-extension://') ||
        tab.url.startsWith('edge://') ||
        tab.url.startsWith('about:')) {
      showStatus('⚠️ 이 페이지에서는 사용할 수 없습니다.\n일반 웹사이트 (google.com, naver.com 등)에서 사용해주세요.', 'error');
      return;
    }

    // 먼저 chrome.storage에서 데이터 읽기
    chrome.storage.local.get(['attendanceExportData'], async (result) => {
      if (chrome.runtime.lastError) {
        showStatus('데이터 읽기 오류: ' + chrome.runtime.lastError.message, 'error');
        return;
      }

      const exportData = result.attendanceExportData;

      if (!exportData) {
        showStatus('저장된 데이터가 없습니다. 먼저 데이터를 추출하세요.', 'error');
        return;
      }

      // executeScript로 직접 콘솔에 출력하는 코드 실행
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: (data) => {
            const { year, month, timestamp, data: studentData } = data;
            const savedDate = new Date(timestamp);

            console.log('========================================');
            console.log('📤 저장된 출결 데이터');
            console.log('========================================\n');
            console.log(`📅 ${year}년 ${month}월 출결 데이터`);
            console.log(`⏰ 저장 시간: ${savedDate.toLocaleString('ko-KR')}`);
            console.log('========================================\n');

            console.log('========================================');
            console.log('👥 학생별 출결 데이터');
            console.log('========================================\n');

            const studentNames = Object.keys(studentData);

            if (studentNames.length === 0) {
              console.log('ℹ️ 데이터가 비어있습니다.');
              return;
            }

            // 학생별로 출력
            studentNames.forEach(studentName => {
              const records = studentData[studentName];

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
            console.log(studentData);
            console.log('\n// JSON 형식:');
            console.log(JSON.stringify(studentData, null, 2));

            console.log('\n========================================');
            console.log(`✅ 출력 완료! 총 ${studentNames.length}명의 학생, ${Object.values(studentData).reduce((sum, records) => sum + records.length, 0)}건의 기록`);
            console.log('========================================\n');
          },
          args: [exportData]
        });

        showStatus('저장된 데이터 출력 완료! 콘솔(F12)을 확인하세요.', 'success');

      } catch (error) {
        console.error('Script execution error:', error);
        showStatus('페이지에 접근할 수 없습니다: ' + error.message, 'error');
      }
    });
  } catch (error) {
    showStatus('오류가 발생했습니다: ' + error.message, 'error');
  }
});

// 자동 추출 버튼 클릭
const autoExtractBtn = document.getElementById('autoExtractBtn');
if (autoExtractBtn) {
  autoExtractBtn.addEventListener('click', async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      // URL 확인 (localhost만 허용)
      if (!tab.url || (!tab.url.includes('localhost') && !tab.url.includes('127.0.0.1'))) {
        showStatus('로컬 출석 관리 페이지에서 실행해주세요.', 'error');
        return;
      }

      // content script 주입 시도
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content.js']
        });
        await new Promise(resolve => setTimeout(resolve, 200));
      } catch (injectError) {
        console.log('Content script already injected or injection failed:', injectError);
      }

      chrome.tabs.sendMessage(
        tab.id,
        { action: 'autoExtractData' },
        (response) => {
          if (chrome.runtime.lastError) {
            console.error('Message error:', chrome.runtime.lastError);
            showStatus('페이지와 통신할 수 없습니다.', 'error');
            return;
          }

          if (response && response.success) {
            showStatus('데이터 자동 추출 완료! 콘솔을 확인하세요.', 'success');
          } else {
            showStatus(response?.message || '자동 추출에 실패했습니다', 'error');
          }
        }
      );
    } catch (error) {
      console.error('Error:', error);
      showStatus('오류가 발생했습니다: ' + error.message, 'error');
    }
  });
}

// 데이터 소스 탐색 버튼 클릭 (제거된 버튼 - null 체크)
if (findDataSourceBtn) {
  findDataSourceBtn.addEventListener('click', async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      // URL 확인
      if (!tab.url || !tab.url.includes('neis.go.kr')) {
        showStatus('나이스(neis.go.kr) 페이지에서 실행해주세요.', 'error');
        return;
      }

      // content script 주입 시도
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content.js']
        });
        await new Promise(resolve => setTimeout(resolve, 200));
      } catch (injectError) {
        console.log('Content script already injected or injection failed:', injectError);
      }

      chrome.tabs.sendMessage(
        tab.id,
        { action: 'findDataSource' },
        (response) => {
          if (chrome.runtime.lastError) {
            console.error('Message error:', chrome.runtime.lastError);
            showStatus('페이지와 통신할 수 없습니다.', 'error');
            return;
          }

          if (response && response.success) {
            showStatus('데이터 소스 탐색 완료! 콘솔(F12)을 확인하세요.', 'success');
          } else {
            showStatus(response?.message || '데이터 소스 탐색에 실패했습니다', 'error');
          }
        }
      );
    } catch (error) {
      console.error('Error:', error);
      showStatus('오류가 발생했습니다: ' + error.message, 'error');
    }
  });
}

// 저장된 값 불러오기 (제거된 입력 필드 - null 체크)
chrome.storage.local.get(['studentName', 'dayNumber', 'attendanceType', 'reasonType'], (result) => {
  if (studentNameInput && result.studentName) studentNameInput.value = result.studentName;
  if (dayNumberInput && result.dayNumber) dayNumberInput.value = result.dayNumber;
  if (attendanceTypeSelect && result.attendanceType) {
    attendanceTypeSelect.value = result.attendanceType;
    attendanceTypeSelect.dispatchEvent(new Event('change'));
    if (reasonTypeSelect && result.reasonType) {
      setTimeout(() => {
        reasonTypeSelect.value = result.reasonType;
      }, 100);
    }
  }
});

// 값 변경 시 저장 (제거된 입력 필드 - null 체크)
[studentNameInput, dayNumberInput, attendanceTypeSelect, reasonTypeSelect]
  .filter(element => element !== null)
  .forEach(element => {
    element.addEventListener('change', () => {
      chrome.storage.local.set({
        studentName: studentNameInput?.value || '',
        dayNumber: dayNumberInput?.value || '',
        attendanceType: attendanceTypeSelect?.value || '',
        reasonType: reasonTypeSelect?.value || ''
      });
    });
  });

// 자동 일괄 입력 버튼 클릭 (제거된 버튼 - null 체크)
const autoBatchBtn = document.getElementById('autoBatchBtn');
if (autoBatchBtn) {
  autoBatchBtn.addEventListener('click', async () => {
    try {
      // 현재 탭 확인
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!tab.url || !tab.url.includes('neis.go.kr')) {
        showStatus('나이스(neis.go.kr) 페이지에서 실행해주세요.', 'error');
        return;
      }

      // content script 주입 시도
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content.js']
        });
        await new Promise(resolve => setTimeout(resolve, 200));
      } catch (injectError) {
        console.log('Content script already injected:', injectError);
      }

      // 창줄이기 4번 실행
      showStatus('창 줄이기 4회 실행 중...', 'info');
      let zoomCount = 0;
      const zoomOut4Times = () => {
        if (zoomCount >= 4) {
          showStatus('창 줄이기 4회 완료! 자동일괄입력 시작...', 'success');

          // 창줄이기 완료 후 자동일괄입력 시작 (완료 콜백 포함)
          startAutoBatchInput(tab, () => {
            // 자동일괄입력 완료 후 창키우기 4번 실행
            showStatus('자동일괄입력 완료! 창 키우기 4회 실행 중...', 'success');

            let zoomInCount = 0;
            const zoomIn4Times = () => {
              if (zoomInCount >= 4) {
                showStatus('✅ 모든 작업 완료!', 'success');
                return;
              }

              chrome.tabs.getZoom(tab.id, (currentZoom) => {
                const newZoom = Math.min(5, currentZoom + 0.1);
                chrome.tabs.setZoom(tab.id, newZoom, () => {
                  if (chrome.runtime.lastError) {
                    console.error('Zoom 조절 실패:', chrome.runtime.lastError);
                    return;
                  }
                  zoomInCount++;
                  console.log(`창 키우기 ${zoomInCount}/4 완료 (${Math.round(newZoom * 100)}%)`);
                  setTimeout(zoomIn4Times, 100);
                });
              });
            };

            // 창키우기 시작
            zoomIn4Times();
          });
          return;
        }

        chrome.tabs.getZoom(tab.id, (currentZoom) => {
          const newZoom = Math.max(0.25, currentZoom - 0.1);
          chrome.tabs.setZoom(tab.id, newZoom, () => {
            if (chrome.runtime.lastError) {
              console.error('Zoom 조절 실패:', chrome.runtime.lastError);
              return;
            }
            zoomCount++;
            console.log(`창 줄이기 ${zoomCount}/4 완료 (${Math.round(newZoom * 100)}%)`);
            // 다음 줌 실행
            setTimeout(zoomOut4Times, 100);
          });
        });
      };

      // 창줄이기 시작
      zoomOut4Times();

    } catch (error) {
      console.error('자동 일괄 입력 오류:', error);
      showStatus('오류가 발생했습니다: ' + error.message, 'error');
    }
  });
}

// 창 줄이기 버튼 클릭 (Ctrl + 마우스 휠 아래 효과) (제거된 버튼 - null 체크)
if (zoomOutBtn) zoomOutBtn.addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // URL 확인
    if (!tab.url || !tab.url.includes('neis.go.kr')) {
      showStatus('나이스(neis.go.kr) 페이지에서 실행해주세요.', 'error');
      return;
    }

    // 브라우저 전체 zoom 사용 (Ctrl + 마우스 휠과 동일)
    chrome.tabs.getZoom(tab.id, (currentZoom) => {
      const newZoom = Math.max(0.25, currentZoom - 0.1); // 최소 25%

      chrome.tabs.setZoom(tab.id, newZoom, () => {
        if (chrome.runtime.lastError) {
          showStatus('Zoom 조절 실패: ' + chrome.runtime.lastError.message, 'error');
          return;
        }
        showStatus(`페이지 Zoom: ${Math.round(newZoom * 100)}% (Ctrl+휠 효과)`, 'success');
      });
    });
  } catch (error) {
    showStatus('오류가 발생했습니다: ' + error.message, 'error');
  }
});

// 창 키우기 버튼 클릭 (Ctrl + 마우스 휠 위 효과) (제거된 버튼 - null 체크)
if (zoomInBtn) zoomInBtn.addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // URL 확인
    if (!tab.url || !tab.url.includes('neis.go.kr')) {
      showStatus('나이스(neis.go.kr) 페이지에서 실행해주세요.', 'error');
      return;
    }

    // 브라우저 전체 zoom 사용 (Ctrl + 마우스 휠과 동일)
    chrome.tabs.getZoom(tab.id, (currentZoom) => {
      const newZoom = Math.min(5, currentZoom + 0.1); // 최대 500%

      chrome.tabs.setZoom(tab.id, newZoom, () => {
        if (chrome.runtime.lastError) {
          showStatus('Zoom 조절 실패: ' + chrome.runtime.lastError.message, 'error');
          return;
        }
        showStatus(`페이지 Zoom: ${Math.round(newZoom * 100)}% (Ctrl+휠 효과)`, 'success');
      });
    });
  } catch (error) {
    showStatus('오류가 발생했습니다: ' + error.message, 'error');
  }
});

// 원래 크기로 되돌리기 버튼 클릭 (Ctrl + 0 효과) (제거된 버튼 - null 체크)
if (zoomResetBtn) zoomResetBtn.addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // URL 확인
    if (!tab.url || !tab.url.includes('neis.go.kr')) {
      showStatus('나이스(neis.go.kr) 페이지에서 실행해주세요.', 'error');
      return;
    }

    // 브라우저 zoom을 100%로 리셋 (Ctrl + 0과 동일)
    chrome.tabs.setZoom(tab.id, 1, () => {
      if (chrome.runtime.lastError) {
        showStatus('Zoom 리셋 실패: ' + chrome.runtime.lastError.message, 'error');
        return;
      }
      showStatus('페이지 Zoom: 100% (Ctrl+0 효과)', 'success');
    });
  } catch (error) {
    showStatus('오류가 발생했습니다: ' + error.message, 'error');
  }
});
