import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  MessageSquare,
  X,
  Send,
  Sparkles,
  Bot,
  Clock,
  BookOpen,
  AlertTriangle,
  QrCode,
  Loader2,
} from 'lucide-react';
import { api, unwrap } from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { getErrorMessage } from '../../utils/format';

const CHAT_COPY = {
  vi: {
    dialogAria: 'Trợ lý AI Truy xuất nguồn gốc',
    title: 'Trợ lý AI D4T AgriTrace',
    checking: 'Đang kiểm tra...',
    ready: 'Sẵn sàng hỗ trợ dữ liệu thật',
    maintenanceShort: 'Đang tạm bảo trì',
    closeAria: 'Thu gọn trợ lý AI',
    openAria: 'Mở trợ lý AI truy xuất nguồn gốc',
    askingBatch: 'Đang hỏi về lô',
    maintenanceBanner:
      'Trợ lý AI hiện đang tạm ngưng để bảo trì theo cấu hình của quản trị viên. Bạn vẫn có thể xem đầy đủ thông tin truy xuất trực tiếp trên trang.',
    welcome:
      'Xin chào! Tôi là trợ lý truy xuất nguồn gốc nông sản D4T. Bạn có thể hỏi về nguồn gốc lô hàng, quy trình canh tác, cách bảo quản hoặc hướng dẫn quét mã QR.',
    fallbackNoInfo: 'Xin lỗi, tôi chưa tìm thấy thông tin phù hợp trong dữ liệu hệ thống.',
    fallbackMaintMsg:
      'Trợ lý AI hiện đang tạm bảo trì theo cấu hình quản trị. Bạn vui lòng xem trực tiếp thông tin truy xuất trên trang hoặc quay lại sau.',
    fallbackError: 'Không thể kết nối tới trợ lý AI lúc này.',
    sourcesLabel: 'Nguồn:',
    systemData: 'Dữ liệu hệ thống',
    respondedIn: (ms) => `Phản hồi trong ${ms} ms`,
    lookingUp: 'Đang tra cứu dữ liệu hệ thống...',
    quickTitle: 'Gợi ý câu hỏi nhanh:',
    inputAria: 'Nhập câu hỏi cho trợ lý AI',
    sendAria: 'Gửi câu hỏi',
    placeholderBatch: (code) => `Hỏi về lô ${code}...`,
    placeholderDefault: 'Nhập câu hỏi về nông sản, mã lô...',
    placeholderMaint: 'Trợ lý AI đang tạm bảo trì',
    fabBatch: (code) => `Hỏi AI về lô ${code}`,
    fabDefault: 'Trợ lý AI Nông sản',
    quickTrace: [
      'Nguồn gốc lô này ở đâu?',
      'Lô này thu hoạch khi nào?',
      'Cách bảo quản nông sản này?',
      'Quy trình canh tác lô này gồm những bước nào?',
    ],
    quickGlobal: [
      'Hướng dẫn quét mã QR truy xuất nguồn gốc?',
      'Hệ thống đang có những nông sản nào?',
      'Cách bảo quản xoài và sầu riêng tươi lâu?',
      'Tôi muốn kiểm tra nguồn gốc một mã lô',
    ],
  },
  en: {
    dialogAria: 'AgriTrace AI Traceability Assistant',
    title: 'D4T AgriTrace AI Assistant',
    checking: 'Checking status...',
    ready: 'Ready with verified data',
    maintenanceShort: 'Under maintenance',
    closeAria: 'Minimize AI assistant',
    openAria: 'Open AI traceability assistant',
    askingBatch: 'Asking about batch',
    maintenanceBanner:
      'The AI assistant is temporarily paused for maintenance by the administrator. You can still view full traceability records directly on this page.',
    welcome:
      'Hello! I am the D4T AgriTrace assistant. Ask me about batch origin, farming stages, storage guides, or how to scan QR traceability labels.',
    fallbackNoInfo: 'Sorry, I could not find matching information in the system records.',
    fallbackMaintMsg:
      'The AI assistant is currently under maintenance. Please review the traceability details directly on the page or check back later.',
    fallbackError: 'Unable to reach the AI assistant right now.',
    sourcesLabel: 'Sources:',
    systemData: 'System records',
    respondedIn: (ms) => `Responded in ${ms} ms`,
    lookingUp: 'Looking up verified records...',
    quickTitle: 'Quick suggestions:',
    inputAria: 'Type a question for the AI assistant',
    sendAria: 'Send question',
    placeholderBatch: (code) => `Ask about batch ${code}...`,
    placeholderDefault: 'Ask about produce or batch codes...',
    placeholderMaint: 'AI assistant is under maintenance',
    fabBatch: (code) => `Ask AI about batch ${code}`,
    fabDefault: 'AgriTrace AI Assistant',
    quickTrace: [
      'Where does this batch come from?',
      'When was this batch harvested?',
      'How should I store this produce?',
      'What farming stages were recorded for this batch?',
    ],
    quickGlobal: [
      'How do I scan a QR traceability label?',
      'Which agricultural products are currently listed?',
      'How to store mango and durian properly?',
      'I want to check the origin of a batch code',
    ],
  },
};

function getSessionId() {
  const key = 'd4t_chatbot_session';
  let sid = sessionStorage.getItem(key);
  if (!sid) {
    sid = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(key, sid);
  }
  return sid;
}

export default function ChatbotWidget() {
  const location = useLocation();
  const { lang } = useLanguage();
  const t = CHAT_COPY[lang] || CHAT_COPY.vi;

  const [open, setOpen] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [statusLoading, setStatusLoading] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'bot',
      isWelcome: true,
      sources: [],
    },
  ]);

  const scrollRef = useRef(null);
  const sessionId = useMemo(() => getSessionId(), []);

  // Automatically detect traceCode ONLY when QR-verified (?qr=) or admin/owner preview (?preview=1)
  const traceCode = useMemo(() => {
    const match = location.pathname.match(/^\/trace\/([^/]+)/i);
    if (!match) return null;
    const params = new URLSearchParams(location.search);
    if (!params.get('qr') && params.get('preview') !== '1') return null;
    return decodeURIComponent(match[1]);
  }, [location.pathname, location.search]);

  const checkStatus = async () => {
    setStatusLoading(true);
    try {
      const res = await api.get('/chatbot/status');
      const data = unwrap(res);
      const isOn =
        typeof data?.enabled === 'boolean'
          ? data.enabled
          : typeof res.data?.enabled === 'boolean'
          ? res.data.enabled
          : true;
      setEnabled(isOn);
    } catch {
      // Keep default enabled if check temporarily fails
    } finally {
      setStatusLoading(false);
    }
  };

  useEffect(() => {
    checkStatus();
  }, [location.pathname]);

  useEffect(() => {
    if (open) {
      checkStatus();
    }
  }, [open]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, sending]);

  const quickQuestions = traceCode ? t.quickTrace : t.quickGlobal;

  const sendQuestion = async (questionText) => {
    const trimmed = questionText.trim();
    if (!trimmed || sending) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    const start = performance.now();
    try {
      const res = await api.post('/chatbot/ask', {
        message: trimmed,
        ...(traceCode ? { traceCode } : {}),
        sessionId,
      });
      const data = unwrap(res) || {};
      const answer = data.answer || data.reply || data.message || t.fallbackNoInfo;
      const sources = Array.isArray(data.sources)
        ? data.sources
        : Array.isArray(data.sources_json)
        ? data.sources_json
        : [];
      const latency =
        data.response_time_ms ?? data.responseTimeMs ?? Math.round(performance.now() - start);

      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          role: 'bot',
          text: answer,
          sources,
          responseTimeMs: latency,
          inScope: data.in_scope ?? data.inScope ?? true,
        },
      ]);
    } catch (err) {
      const status = err.response?.status;
      if (status === 503) {
        setEnabled(false);
        setMessages((prev) => [
          ...prev,
          {
            id: `b-${Date.now()}`,
            role: 'bot',
            text: lang === 'en' ? t.fallbackMaintMsg : err.response?.data?.message || t.fallbackMaintMsg,
            isMaintenance: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `b-${Date.now()}`,
            role: 'bot',
            text: lang === 'en' ? t.fallbackError : getErrorMessage(err, t.fallbackError),
            isError: true,
          },
        ]);
      }
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendQuestion(input);
  };

  return (
    <div
      className={`no-print fixed right-4 z-40 sm:bottom-6 sm:right-6 ${
        traceCode ? 'bottom-20 md:bottom-6' : 'bottom-4'
      }`}
    >
      {open ? (
        <div
          role="dialog"
          aria-label={t.dialogAria}
          className="flex h-[min(560px,calc(100vh-5rem))] w-[min(390px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-brand-200 bg-white shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between bg-brand-800 px-4 py-3.5 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
                <Bot className="h-5 w-5 text-brand-100" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-bold leading-tight">{t.title}</h3>
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-brand-100">
                  <span
                    className={`h-2 w-2 rounded-full ${enabled ? 'bg-brand-400' : 'bg-harvest-500'}`}
                    aria-hidden="true"
                  />
                  {statusLoading ? t.checking : enabled ? t.ready : t.maintenanceShort}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t.closeAria}
              className="rounded-lg p-1.5 text-brand-100 transition-colors hover:bg-white/15 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Active Batch Context Chip */}
          {traceCode && (
            <div className="flex items-center gap-2 border-b border-brand-100 bg-brand-50 px-3.5 py-2 text-xs font-medium text-brand-800">
              <QrCode className="h-3.5 w-3.5 shrink-0 text-brand-700" aria-hidden="true" />
              <span className="truncate">
                {t.askingBatch} <strong className="font-mono">{traceCode}</strong>
              </span>
            </div>
          )}

          {/* Maintenance Banner */}
          {!enabled && (
            <div className="flex items-start gap-2.5 border-b border-harvest-200 bg-harvest-50 px-3.5 py-3 text-xs text-harvest-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-harvest-600" aria-hidden="true" />
              <p className="leading-relaxed">{t.maintenanceBanner}</p>
            </div>
          )}

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-earth-50/70 p-3.5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'rounded-br-md bg-brand-700 text-white'
                      : msg.isMaintenance || msg.isError
                      ? 'rounded-bl-md border border-harvest-200 bg-harvest-50 text-earth-800'
                      : 'rounded-bl-md border border-earth-200 bg-white text-earth-800 shadow-sm'
                  }`}
                >
                  {msg.isWelcome ? t.welcome : msg.text}

                  {/* Sources & Latency */}
                  {msg.role === 'bot' && (msg.sources?.length > 0 || msg.responseTimeMs !== undefined) && (
                    <div className="mt-2.5 space-y-1.5 border-t border-earth-100 pt-2 text-[11px] text-earth-500">
                      {msg.sources?.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1">
                          <BookOpen className="h-3 w-3 shrink-0 text-brand-700" aria-hidden="true" />
                          <span className="font-medium text-earth-600">{t.sourcesLabel}</span>
                          {msg.sources.slice(0, 4).map((src, i) => (
                            <span
                              key={i}
                              className="rounded-md bg-brand-50 px-1.5 py-0.5 text-[10px] font-medium text-brand-800"
                            >
                              {typeof src === 'string'
                                ? src
                                : src.title || src.label || src.type || t.systemData}
                            </span>
                          ))}
                        </div>
                      )}
                      {msg.responseTimeMs !== undefined && (
                        <div className="flex items-center gap-1 text-[10px] text-earth-400">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          <span>{t.respondedIn(msg.responseTimeMs)}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex items-start">
                <div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-earth-200 bg-white px-3.5 py-2.5 text-xs text-earth-500 shadow-sm">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-700" />
                  {t.lookingUp}
                </div>
              </div>
            )}

            {/* Quick Suggestion Chips */}
            {enabled && !sending && (
              <div className="pt-1">
                <p className="mb-1.5 text-[11px] font-medium text-earth-500">{t.quickTitle}</p>
                <div className="flex flex-wrap gap-1.5">
                  {quickQuestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendQuestion(q)}
                      className="rounded-full border border-brand-200 bg-white px-2.5 py-1 text-left text-xs font-medium text-brand-800 transition-colors hover:bg-brand-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-earth-200 bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={!enabled || sending}
              aria-label={t.inputAria}
              placeholder={
                enabled
                  ? traceCode
                    ? t.placeholderBatch(traceCode)
                    : t.placeholderDefault
                  : t.placeholderMaint
              }
              className="input-field py-2 text-sm"
            />
            <button
              type="submit"
              disabled={!enabled || sending || !input.trim()}
              aria-label={t.sendAria}
              className="btn-primary h-10 w-10 shrink-0 px-0"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t.openAria}
          className="group flex items-center gap-2.5 rounded-full bg-brand-700 px-4 py-3 text-sm font-semibold text-white shadow-lg transition-all duration-200 hover:bg-brand-800 hover:shadow-xl"
        >
          <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-white/15">
            <Sparkles className="h-3.5 w-3.5 text-brand-100" aria-hidden="true" />
            {enabled && (
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-brand-700 bg-brand-400" />
            )}
          </span>
          <span className="hidden sm:inline">
            {traceCode ? t.fabBatch(traceCode) : t.fabDefault}
          </span>
          <MessageSquare className="h-4 w-4 sm:hidden" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
