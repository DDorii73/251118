import './style.css'
import { callGPTAPI, Chatbot } from './chatbot.js'
import Swal from 'sweetalert2'

const FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSd_FqfgUxzqVYMYNe3ebtcgNDhqsydwWrLz7PrOx4PuXuOTsA/formResponse';

const ENTRY_POINTS = {
  name: 'entry.712120728',
  studentId: 'entry.908954067',
  message: 'entry.1380098409',
  chatConversation: 'entry.1583999497',
  reflectionAndFeedback: 'entry.598770945'
};

// 환경 변수 확인 (디버깅용)
console.log('🔍 환경 변수 로드 확인:', {
  'VITE_OPENAI_API_KEY': import.meta.env.VITE_OPENAI_API_KEY,
  '모드': import.meta.env.MODE,
  '개발 모드': import.meta.env.DEV,
  '전체 env': import.meta.env
});

document.querySelector('#app').innerHTML = `
  <div class="main-container">
    <div class="header">
      <h1>✨ 설문 제출하기 ✨</h1>
      <p class="subtitle">여러분의 소중한 의견을 들려주세요! 💬</p>
      <button id="submitAllBtn" class="submit-all-btn">
        <span class="btn-text">모든 내용 한 번에 제출하기</span>
        <span class="btn-icon">🚀</span>
      </button>
      <div id="submitAllMessage" class="message"></div>
    </div>
    
    <div class="sections-container">
      <!-- 챗봇 섹션 -->
      <div class="section chat-section">
        <div class="section-header">
          <h2>🤖 오늘 목표 공부 시간 챗봇</h2>
          <p class="section-subtitle">챗봇과 대화하고 제출하세요</p>
        </div>
        <div class="chat-container">
          <div id="chatMessages" class="chat-messages"></div>
          <div class="chat-input-container">
            <input type="text" id="chatInput" class="chat-input" placeholder="메시지를 입력하세요...">
            <button id="chatSendBtn" class="chat-send-btn">전송</button>
          </div>
        </div>
        <div id="chatStatusMessage" class="message"></div>
      </div>

      <!-- 기존 폼 섹션 -->
      <div class="section form-section">
        <div class="section-header">
          <h2>📝 기본 설문</h2>
          <p class="section-subtitle">이름, 학번, 하고싶은 말</p>
        </div>
        <form id="surveyForm" class="form">
          <div class="form-group">
            <label for="name">
              <span class="label-icon">👤</span>
              이름
            </label>
            <input type="text" id="name" name="name" placeholder="이름을 입력해주세요" required>
          </div>
          <div class="form-group">
            <label for="studentId">
              <span class="label-icon">🎓</span>
              학번
            </label>
            <input type="text" id="studentId" name="studentId" placeholder="학번을 입력해주세요" required>
          </div>
          <div class="form-group">
            <label for="messageInput">
              <span class="label-icon">💭</span>
              하고싶은 말
            </label>
            <textarea id="messageInput" name="message" rows="5" placeholder="자유롭게 작성해주세요 😊" required></textarea>
          </div>
          <div id="statusMessage" class="message"></div>
        </form>
      </div>

      <!-- 자기 성찰 섹션 -->
      <div class="section reflection-section">
        <div class="section-header">
          <h2>💭 어제 공부 시간 자기 성찰</h2>
          <p class="section-subtitle">성찰을 작성하고 GPT 피드백 받기</p>
        </div>
        <form id="reflectionForm" class="form">
          <div class="form-group">
            <label for="reflectionInput">
              <span class="label-icon">✍️</span>
              자기 성찰 작성
            </label>
            <textarea id="reflectionInput" name="reflection" rows="8" placeholder="어제 공부한 시간에 대해 자유롭게 성찰해보세요..." required></textarea>
          </div>
          <div id="reflectionStatusMessage" class="message"></div>
          <div id="gptFeedback" class="gpt-feedback" style="display: none;">
            <h3>🤖 GPT 피드백</h3>
            <div id="gptFeedbackContent" class="gpt-feedback-content"></div>
          </div>
        </form>
      </div>
    </div>
  </div>
`;

// 챗봇 초기화 (통합 제출을 위해 제출 버튼 없이 초기화)
const chatbot = new Chatbot({
  chatMessagesId: 'chatMessages',
  chatInputId: 'chatInput',
  chatSendBtnId: 'chatSendBtn',
  chatSubmitBtnId: null, // 통합 제출 사용으로 개별 제출 버튼 제거
  chatStatusMessageId: 'chatStatusMessage',
  formUrl: FORM_URL,
  entryPoint: ENTRY_POINTS.chatConversation,
  systemMessage: '당신은 공부 시간 관리에 도움을 주는 친근한 챗봇입니다. 오늘 목표 공부 시간에 대해 대화하며 격려하고 조언해주세요.',
  initialMessage: '안녕하세요! 오늘 목표 공부 시간에 대해 대화해볼까요? 몇 시간 공부하실 계획이신가요?'
});

// GPT 피드백 관련 요소
const gptFeedback = document.getElementById('gptFeedback');
const gptFeedbackContent = document.getElementById('gptFeedbackContent');

// 통합 제출 기능
const submitAllBtn = document.getElementById('submitAllBtn');
const submitAllMessage = document.getElementById('submitAllMessage');

submitAllBtn.addEventListener('click', async () => {
  // 입력값 수집
  const name = document.getElementById('name').value.trim();
  const studentId = document.getElementById('studentId').value.trim();
  const message = document.getElementById('messageInput').value.trim();
  const reflectionText = document.getElementById('reflectionInput').value.trim();
  
  // 필수 항목 확인
  if (!name || !studentId || !message) {
    await Swal.fire({
      icon: 'warning',
      title: '필수 입력 항목',
      text: '이름, 학번, 하고싶은 말은 필수 입력 항목입니다.',
      confirmButtonText: '확인',
      confirmButtonColor: '#667eea'
    });
    return;
  }
  
  submitAllBtn.disabled = true;
  submitAllBtn.innerHTML = '<span class="btn-text">제출 중...</span> <span class="btn-icon">⏳</span>';
  submitAllMessage.textContent = '';
  submitAllMessage.className = 'message';
  
  try {
    // 1. 기본 설문 데이터 제출
    const formData1 = new FormData();
    formData1.append(ENTRY_POINTS.name, name);
    formData1.append(ENTRY_POINTS.studentId, studentId);
    formData1.append(ENTRY_POINTS.message, message);
    
    await fetch(FORM_URL, {
      method: 'POST',
      mode: 'no-cors',
      body: formData1
    });
    
    // 2. 챗봇 대화 내용 제출 (대화가 있는 경우)
    if (chatbot.chatHistory && chatbot.chatHistory.length > 0) {
      const conversationText = chatbot.chatHistory.map(msg => 
        `${msg.role === 'user' ? '사용자' : '챗봇'}: ${msg.content}`
      ).join('\n\n');
      
      const formData2 = new FormData();
      formData2.append(ENTRY_POINTS.chatConversation, conversationText);
      
      await fetch(FORM_URL, {
        method: 'POST',
        mode: 'no-cors',
        body: formData2
      });
    }
    
    // 3. 자기 성찰 + GPT 피드백 제출 (작성된 경우)
    if (reflectionText) {
      // GPT 피드백 생성 중 알림
      Swal.fire({
        title: 'GPT 피드백 생성 중...',
        text: '잠시만 기다려주세요',
        allowOutsideClick: false,
        allowEscapeKey: false,
        didOpen: () => {
          Swal.showLoading();
        }
      });
      
      const feedback = await callGPTAPI(
        [{ role: 'user', content: `다음은 어제 공부한 시간에 대한 자기 성찰입니다. 격려와 건설적인 피드백을 제공해주세요:\n\n${reflectionText}` }],
        '당신은 학습 코치입니다. 사용자의 자기 성찰에 대해 긍정적으로 격려하고, 구체적이고 실용적인 피드백을 제공해주세요.'
      );
      
      // GPT 피드백 표시
      gptFeedbackContent.textContent = feedback;
      gptFeedback.style.display = 'block';
      
      const combinedText = `[자기 성찰]\n${reflectionText}\n\n[GPT 피드백]\n${feedback}`;
      
      const formData3 = new FormData();
      formData3.append(ENTRY_POINTS.reflectionAndFeedback, combinedText);
      
      await fetch(FORM_URL, {
        method: 'POST',
        mode: 'no-cors',
        body: formData3
      });
    }
    
    // 제출 완료 알림
    await Swal.fire({
      icon: 'success',
      title: '제출 완료! 🎉',
      html: `
        <p style="font-size: 1.1em; margin-bottom: 10px;">모든 내용이 성공적으로 제출되었습니다!</p>
        <p style="color: #718096; font-size: 0.95em;">감사합니다 😊</p>
      `,
      confirmButtonText: '확인',
      confirmButtonColor: '#667eea',
      width: '500px',
      customClass: {
        popup: 'swal-custom-popup',
        title: 'swal-custom-title',
        htmlContainer: 'swal-custom-html'
      }
    });
    
    // 폼 초기화
    document.getElementById('surveyForm').reset();
    document.getElementById('reflectionInput').value = '';
    chatbot.reset();
    gptFeedback.style.display = 'none';
    
  } catch (error) {
    await Swal.fire({
      icon: 'error',
      title: '제출 실패',
      html: `
        <p style="font-size: 1.1em; margin-bottom: 10px;">제출 중 오류가 발생했습니다.</p>
        <p style="color: #718096; font-size: 0.95em;">${error.message}</p>
      `,
      confirmButtonText: '확인',
      confirmButtonColor: '#f56565',
      width: '500px'
    });
  } finally {
    submitAllBtn.disabled = false;
    submitAllBtn.innerHTML = '<span class="btn-text">모든 내용 한 번에 제출하기</span> <span class="btn-icon">🚀</span>';
  }
});
