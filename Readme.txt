로컬스토리지에 


{
  "강서현": [
    {
      "날짜": "12",
      "사유": "체험학습",
      "상태": "체험학습"
    }
  ],
  "김규민": [
    {
      "날짜": "4",
      "사유": "체험학습",
      "상태": "체험학습"
    },
    {
      "날짜": "5",
      "사유": "감기",
      "상태": "병결"
    },
    {
      "날짜": "9",
      "사유": "감기",
      "상태": "병결"
    },
    {
      "날짜": "10",
      "사유": "체험학습",
      "상태": "체험학습"
    },
    {
      "날짜": "11",
      "사유": "감기",
      "상태": "법정전염병"
    }
  ],
  "류현정": [
    {
      "날짜": "3",
      "사유": "체험학습",
      "상태": "체험학습"
    },
    {
      "날짜": "8",
      "사유": "체험학습",
      "상태": "체험학습"
    }
  ]
}




이렇게 입력되어있어. 

비고등록 버튼을 누르면,  
<div class="cl-form-placeholder" data-role="placeholder" data-direction="column" data-origin-index="0" style="grid-area: 2 / 2 / span 4 / span 1; min-width: 0px; z-index: -1;"></div> 와 같은 창이 나타나 

학생들 이름은 <div class="cl-text" style="display: table-cell; height: 100%; max-height: 35px; width: 100%;">차민서</div>, <div class="cl-text" style="display: table-cell; height: 100%; max-height: 35px; width: 100%;">이상현</div> 와 같은 열에 저장되어있어.

일자는 <div class="cl-text cl-grid-cell-inherit" style="display: table-cell;">일자</div>와 같아. <div class="cl-text" style="display: table-cell; height: 100%; max-height: 35px; width: 100%;">2025.12.03.</div>, <div class="cl-text" style="display: table-cell; height: 100%; max-height: 35px; width: 100%;">2025.12.05.</div> 에서 일자(day)를 파싱해 

위에 저장된 딕셔너리의 학생이 비고등록의 학생이름과 일치하고, 일자(04와 같은 경우는 4로 취급)와 날짜가 str로 봤을 때 일치하면, 비고<div class="cl-text" style="display: table-cell; height: 100%; max-height: 35px; width: 100%;"></div> 에 "사유"값을 입력하도록  비고등록 버튼 이후에 일어날 기능으로 추가해줘 








