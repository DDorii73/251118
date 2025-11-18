// GPT API 호출 함수
export async function callGPTAPI(messages, systemMessage = '') {
  let apiKey = import.meta.env.VITE_OPENAI_API_KEY;
  
  // API 키 정리 (앞뒤 공백 제거)
  if (apiKey) {
    apiKey = apiKey.trim();
  }
  
  // 디버깅: 환경 변수 확인
  console.log('🔍 환경 변수 확인:', {
    'import.meta.env.VITE_OPENAI_API_KEY': apiKey ? `${apiKey.substring(0, 10)}...` : '없음',
    '타입': typeof apiKey,
    '길이': apiKey ? apiKey.length : 0,
    '시작 부분': apiKey ? apiKey.substring(0, 7) : '없음'
  });
  
  if (!apiKey || apiKey === 'your_api_key_here' || apiKey === '') {
    console.error('❌ API 키 오류:', {
      'apiKey 값': apiKey ? '설정됨 (길이: ' + apiKey.length + ')' : '없음',
      '전체 import.meta.env': import.meta.env
    });
    throw new Error('OpenAI API 키가 설정되지 않았습니다. .env 파일에 VITE_OPENAI_API_KEY를 설정하고 개발 서버를 재시작해주세요.');
  }

  // API 키 형식 검증
  if (!apiKey.startsWith('sk-')) {
    throw new Error('API 키 형식이 올바르지 않습니다. OpenAI API 키는 "sk-"로 시작해야 합니다.');
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo',
        messages: systemMessage 
          ? [{ role: 'system', content: systemMessage }, ...messages]
          : messages,
        temperature: 0.7
      })
    }).catch(fetchError => {
      // 네트워크 오류 상세 정보
      console.error('❌ Fetch 오류 상세:', fetchError);
      throw new Error(`네트워크 요청 실패: ${fetchError.message}. 인터넷 연결을 확인하거나 CORS 문제일 수 있습니다.`);
    });

    if (!response.ok) {
      let errorMessage = 'GPT API 호출 실패';
      try {
        const errorData = await response.json();
        errorMessage = errorData.error?.message || `HTTP ${response.status}: ${response.statusText}`;
        
        // API 키 관련 오류인 경우 더 친절한 메시지 제공
        if (errorMessage.includes('API key') || errorMessage.includes('Incorrect API key')) {
          throw new Error('API 키가 올바르지 않거나 만료되었습니다. OpenAI 플랫폼(https://platform.openai.com/account/api-keys)에서 새로운 API 키를 발급받아 .env 파일에 설정하고 개발 서버를 재시작해주세요.');
        }
      } catch (parseError) {
        // JSON 파싱 실패 시 상태 코드로 판단
        errorMessage = `HTTP ${response.status}: ${response.statusText}`;
      }
      
      throw new Error(errorMessage);
    }

    const data = await response.json();
    return data.choices[0].message.content;
  } catch (error) {
    // 네트워크 오류 등 기타 오류 처리
    console.error('❌ GPT API 호출 오류:', error);
    
    if (error.message.includes('API 키') || error.message.includes('API key')) {
      throw error;
    }
    
    if (error.message.includes('Failed to fetch') || error.message.includes('네트워크')) {
      throw new Error('네트워크 연결에 실패했습니다. 다음을 확인해주세요:\n1. 인터넷 연결 상태\n2. 방화벽 설정\n3. OpenAI API 서버 상태\n\n브라우저 콘솔에서 더 자세한 오류 정보를 확인할 수 있습니다.');
    }
    
    throw new Error(`GPT API 호출 중 오류가 발생했습니다: ${error.message}`);
  }
}

// 챗봇 초기화 및 관리 클래스
export class Chatbot {
  constructor(config) {
    this.chatMessages = document.getElementById(config.chatMessagesId);
    this.chatInput = document.getElementById(config.chatInputId);
    this.chatSendBtn = document.getElementById(config.chatSendBtnId);
    this.chatSubmitBtn = config.chatSubmitBtnId ? document.getElementById(config.chatSubmitBtnId) : null;
    this.chatStatusMessage = document.getElementById(config.chatStatusMessageId);
    this.formUrl = config.formUrl;
    this.entryPoint = config.entryPoint;
    this.systemMessage = config.systemMessage || '당신은 공부 시간 관리에 도움을 주는 친근한 챗봇입니다. 오늘 목표 공부 시간에 대해 대화하며 격려하고 조언해주세요.';
    this.initialMessage = config.initialMessage || '안녕하세요! 오늘 목표 공부 시간에 대해 대화해볼까요? 몇 시간 공부하실 계획이신가요?';
    
    this.chatHistory = [];
    this.init();
  }

  init() {
    // 초기 인사 메시지
    this.addChatMessage('assistant', this.initialMessage);
    
    // 이벤트 리스너 설정
    this.chatSendBtn.addEventListener('click', () => this.sendMessage());
    this.chatInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') this.sendMessage();
    });
    // 제출 버튼이 있는 경우에만 이벤트 리스너 추가
    if (this.chatSubmitBtn) {
      this.chatSubmitBtn.addEventListener('click', () => this.submitConversation());
    }
  }

  // 채팅 메시지 추가
  addChatMessage(role, content) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `chat-message ${role}`;
    messageDiv.innerHTML = `
      <div class="chat-message-content">
        <span class="chat-role">${role === 'user' ? '👤 나' : '🤖 챗봇'}</span>
        <p>${content}</p>
      </div>
    `;
    this.chatMessages.appendChild(messageDiv);
    this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
  }

  // 메시지 전송
  async sendMessage() {
    const message = this.chatInput.value.trim();
    if (!message) return;

    this.addChatMessage('user', message);
    this.chatHistory.push({ role: 'user', content: message });
    this.chatInput.value = '';
    this.chatSendBtn.disabled = true;

    try {
      const response = await callGPTAPI(this.chatHistory, this.systemMessage);
      this.addChatMessage('assistant', response);
      this.chatHistory.push({ role: 'assistant', content: response });
    } catch (error) {
      this.addChatMessage('assistant', `오류가 발생했습니다: ${error.message}`);
    } finally {
      this.chatSendBtn.disabled = false;
    }
  }

  // 대화 내용 제출
  async submitConversation() {
    if (this.chatHistory.length === 0) {
      this.chatStatusMessage.innerHTML = '⚠️ 대화 내용이 없습니다. 먼저 대화를 나눠주세요.';
      this.chatStatusMessage.className = 'message error';
      return;
    }

    const conversationText = this.chatHistory.map(msg => 
      `${msg.role === 'user' ? '사용자' : '챗봇'}: ${msg.content}`
    ).join('\n\n');

    this.chatSubmitBtn.disabled = true;
    this.chatSubmitBtn.innerHTML = '<span class="btn-text">제출 중...</span> <span class="btn-icon">⏳</span>';
    this.chatStatusMessage.textContent = '';
    this.chatStatusMessage.className = 'message';

    try {
      const formData = new FormData();
      formData.append(this.entryPoint, conversationText);

      await fetch(this.formUrl, {
        method: 'POST',
        mode: 'no-cors',
        body: formData
      });

      this.chatStatusMessage.innerHTML = '✅ 대화 내용이 제출되었습니다! 감사합니다 😊';
      this.chatStatusMessage.className = 'message success';
    } catch (error) {
      this.chatStatusMessage.innerHTML = '❌ 제출 중 오류가 발생했습니다. 다시 시도해주세요 😅';
      this.chatStatusMessage.className = 'message error';
    } finally {
      this.chatSubmitBtn.disabled = false;
      this.chatSubmitBtn.innerHTML = '<span class="btn-text">대화 내용 제출하기</span> <span class="btn-icon">📤</span>';
    }
  }

  // 대화 기록 초기화
  reset() {
    this.chatHistory = [];
    this.chatMessages.innerHTML = '';
    this.addChatMessage('assistant', this.initialMessage);
  }
}

