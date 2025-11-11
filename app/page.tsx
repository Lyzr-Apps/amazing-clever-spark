'use client'

import { useState, useRef, useEffect } from 'react'
import { MessageCircle, Send, X, ChevronDown, ThumbsUp, ThumbsDown, Loader, Phone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'

interface Message {
  id: string
  type: 'user' | 'agent'
  content: string
  timestamp: Date
  rating?: 'thumbs_up' | 'thumbs_down' | null
  confidence?: number
  sources?: string[]
}

interface ConversationContext {
  sessionId: string
  userId?: string
  history: Message[]
}

const AGENT_ID = '691322cefef1b728eed34f87'

export default function HomePage() {
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [sessionId, setSessionId] = useState('')
  const [showEscalationForm, setShowEscalationForm] = useState(false)
  const [escalationData, setEscalationData] = useState({ name: '', email: '' })
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const [typingIndicator, setTypingIndicator] = useState(false)

  // Initialize session
  useEffect(() => {
    const newSessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    setSessionId(newSessionId)

    // Load saved conversation if exists
    const saved = localStorage.getItem(`chat_${newSessionId}`)
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        setMessages(parsed.map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) })))
      } catch (e) {
        console.error('Failed to load saved messages', e)
      }
    }

    // Welcome message
    setMessages((prev) => [
      ...prev,
      {
        id: `msg_${Date.now()}`,
        type: 'agent',
        content: "Hi there! How can I help you today? I'm here to answer questions about our products, services, and policies.",
        timestamp: new Date(),
        rating: null,
      },
    ])
  }, [])

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, typingIndicator])

  // Save conversation
  useEffect(() => {
    if (messages.length > 1 && sessionId) {
      localStorage.setItem(`chat_${sessionId}`, JSON.stringify(messages))
    }
  }, [messages, sessionId])

  const formatTimeAgo = (date: Date) => {
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)

    if (diffMins === 0) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    const diffHours = Math.floor(diffMins / 60)
    if (diffHours < 24) return `${diffHours}h ago`
    return date.toLocaleDateString()
  }

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!input.trim()) return

    // Add user message
    const userMessage: Message = {
      id: `msg_${Date.now()}`,
      type: 'user',
      content: input,
      timestamp: new Date(),
      rating: null,
    }

    setMessages((prev) => [...prev, userMessage])
    setInput('')
    setIsLoading(true)
    setTypingIndicator(true)

    try {
      // Call agent API
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: input,
          agent_id: AGENT_ID,
          session_id: sessionId,
          conversation_context: messages.slice(-5).map((m) => ({
            role: m.type === 'user' ? 'user' : 'assistant',
            content: m.content,
          })),
        }),
      })

      const data = await response.json()
      setTypingIndicator(false)

      // Handle response
      if (data.success && data.response) {
        const agentMessage: Message = {
          id: `msg_${Date.now() + 1}`,
          type: 'agent',
          content: typeof data.response === 'string' ? data.response : data.response.response || 'Unable to process response',
          timestamp: new Date(),
          rating: null,
          confidence: data.response?.confidence,
          sources: data.response?.sources_used,
        }

        setMessages((prev) => [...prev, agentMessage])

        // Show escalation option if needed
        if (data.response?.escalation_needed) {
          setTimeout(() => {
            setShowEscalationForm(true)
          }, 500)
        }
      } else {
        // Error response
        const errorMessage: Message = {
          id: `msg_${Date.now() + 1}`,
          type: 'agent',
          content: "Sorry, I encountered an error processing your request. Please try again or speak with our support team.",
          timestamp: new Date(),
          rating: null,
        }
        setMessages((prev) => [...prev, errorMessage])
      }
    } catch (error) {
      setTypingIndicator(false)
      console.error('Error sending message:', error)

      const errorMessage: Message = {
        id: `msg_${Date.now() + 1}`,
        type: 'agent',
        content: "I'm having trouble reaching our support system. Please try again in a moment.",
        timestamp: new Date(),
        rating: null,
      }
      setMessages((prev) => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
      setTypingIndicator(false)
    }
  }

  const handleRating = (messageId: string, rating: 'thumbs_up' | 'thumbs_down') => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === messageId
          ? { ...msg, rating: msg.rating === rating ? null : rating }
          : msg
      )
    )
  }

  const handleEscalation = (e: React.FormEvent) => {
    e.preventDefault()

    if (!escalationData.name.trim() || !escalationData.email.trim()) {
      return
    }

    // Add escalation message
    const escalationMessage: Message = {
      id: `msg_${Date.now()}`,
      type: 'agent',
      content: `Thank you, ${escalationData.name}! I've noted your request and our support team will contact you at ${escalationData.email} within 2 hours. Your ticket number is #${Math.random().toString(36).substr(2, 9).toUpperCase()}.`,
      timestamp: new Date(),
      rating: null,
    }

    setMessages((prev) => [...prev, escalationMessage])
    setShowEscalationForm(false)
    setEscalationData({ name: '', email: '' })
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Website content */}
      <div className="max-w-4xl mx-auto px-6 py-20">
        <div className="text-center mb-16">
          <h1 className="text-5xl font-bold text-white mb-6">Customer Support AI Agent</h1>
          <p className="text-xl text-slate-300 mb-8">
            Intelligent conversational support powered by advanced AI. Get instant answers to your questions 24/7.
          </p>
          <div className="grid grid-cols-3 gap-8 mt-12">
            <div className="p-6 bg-slate-700 bg-opacity-50 rounded-lg border border-slate-600">
              <h3 className="text-white font-semibold mb-2">Instant Answers</h3>
              <p className="text-slate-300 text-sm">Get responses immediately from our knowledge base</p>
            </div>
            <div className="p-6 bg-slate-700 bg-opacity-50 rounded-lg border border-slate-600">
              <h3 className="text-white font-semibold mb-2">Context Aware</h3>
              <p className="text-slate-300 text-sm">Agent remembers your conversation history</p>
            </div>
            <div className="p-6 bg-slate-700 bg-opacity-50 rounded-lg border border-slate-600">
              <h3 className="text-white font-semibold mb-2">Human Escalation</h3>
              <p className="text-slate-300 text-sm">Connect with our team for complex issues</p>
            </div>
          </div>
        </div>

        {/* Sample conversations */}
        <div className="mt-16">
          <h2 className="text-3xl font-bold text-white mb-8">How It Works</h2>
          <div className="grid grid-cols-1 gap-6">
            <Card className="bg-slate-800 border-slate-700 p-6">
              <div className="space-y-4">
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center flex-shrink-0 text-white text-sm font-semibold">
                    You
                  </div>
                  <div className="flex-1">
                    <p className="text-slate-300 bg-blue-500 bg-opacity-20 rounded-lg p-3 inline-block max-w-sm">
                      What's your refund policy?
                    </p>
                  </div>
                </div>
                <div className="flex gap-4 justify-end">
                  <div className="flex-1 flex justify-end">
                    <div className="flex gap-2">
                      <div className="text-right">
                        <p className="text-slate-300 bg-slate-700 rounded-lg p-3 inline-block max-w-sm">
                          We offer a 30-day money-back guarantee on all purchases. Simply contact our support team with your order number and reason for return.
                        </p>
                      </div>
                      <div className="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0 text-white text-sm font-semibold">
                        AI
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* Chat Widget - Floating Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-8 right-8 bg-blue-600 hover:bg-blue-700 text-white p-4 rounded-full shadow-lg hover:shadow-xl transition-all duration-200 animate-pulse"
          aria-label="Open chat"
        >
          <MessageCircle size={28} />
        </button>
      )}

      {/* Chat Widget - Chat Interface */}
      {isOpen && (
        <div className="fixed bottom-8 right-8 w-96 max-h-[600px] bg-white rounded-lg shadow-2xl flex flex-col overflow-hidden border border-gray-200 z-50">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <MessageCircle size={20} />
              <div>
                <h3 className="font-semibold">Customer Support</h3>
                <div className="flex items-center gap-2 text-xs text-blue-100">
                  <span className="w-2 h-2 bg-green-400 rounded-full"></span>
                  Online
                </div>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 hover:bg-blue-500 rounded transition-colors"
              aria-label="Close chat"
            >
              <X size={20} />
            </button>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 bg-gray-50 space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 animate-fadeIn ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.type === 'agent' && (
                  <div className="w-7 h-7 rounded-full bg-blue-500 flex items-center justify-center flex-shrink-0 text-white text-xs font-semibold">
                    AI
                  </div>
                )}
                <div className={`flex-1 ${msg.type === 'user' ? 'flex justify-end' : ''}`}>
                  <div
                    className={`p-3 rounded-lg max-w-xs word-break ${
                      msg.type === 'user'
                        ? 'bg-blue-600 text-white rounded-br-none'
                        : 'bg-white text-gray-900 border border-gray-200 rounded-bl-none'
                    }`}
                  >
                    <p className="text-sm leading-relaxed">{msg.content}</p>
                    {msg.type === 'agent' && msg.sources && msg.sources.length > 0 && (
                      <div className="mt-2 text-xs opacity-60 flex gap-1 flex-wrap">
                        {msg.sources.slice(0, 2).map((source, idx) => (
                          <Badge key={idx} variant="secondary" className="text-xs">
                            {source}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="text-xs text-gray-500 mt-1 px-3">
                    {formatTimeAgo(msg.timestamp)}
                  </div>

                  {/* Rating Buttons */}
                  {msg.type === 'agent' && (
                    <div className="flex gap-1 mt-2 px-3">
                      <button
                        onClick={() => handleRating(msg.id, 'thumbs_up')}
                        className={`p-1 rounded transition-colors ${
                          msg.rating === 'thumbs_up'
                            ? 'bg-green-100 text-green-600'
                            : 'hover:bg-gray-200 text-gray-500'
                        }`}
                        aria-label="Rate helpful"
                      >
                        <ThumbsUp size={16} />
                      </button>
                      <button
                        onClick={() => handleRating(msg.id, 'thumbs_down')}
                        className={`p-1 rounded transition-colors ${
                          msg.rating === 'thumbs_down'
                            ? 'bg-red-100 text-red-600'
                            : 'hover:bg-gray-200 text-gray-500'
                        }`}
                        aria-label="Rate unhelpful"
                      >
                        <ThumbsDown size={16} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* Typing Indicator */}
            {typingIndicator && (
              <div className="flex gap-3">
                <div className="w-7 h-7 rounded-full bg-blue-500 flex items-center justify-center flex-shrink-0 text-white text-xs font-semibold">
                  AI
                </div>
                <div className="bg-white text-gray-900 rounded-lg rounded-bl-none p-3 flex gap-1">
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Escalation Form */}
          <Dialog open={showEscalationForm} onOpenChange={setShowEscalationForm}>
            <DialogContent className="bg-white border-gray-200">
              <DialogTitle>Connect with Our Support Team</DialogTitle>
              <DialogDescription>We'll have a specialist contact you shortly</DialogDescription>
              <form onSubmit={handleEscalation} className="space-y-4">
                <Input
                  placeholder="Your name"
                  value={escalationData.name}
                  onChange={(e) => setEscalationData({ ...escalationData, name: e.target.value })}
                  className="border-gray-300"
                />
                <Input
                  type="email"
                  placeholder="Your email"
                  value={escalationData.email}
                  onChange={(e) => setEscalationData({ ...escalationData, email: e.target.value })}
                  className="border-gray-300"
                />
                <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-700">
                  Submit
                </Button>
              </form>
            </DialogContent>
          </Dialog>

          {/* Input Area */}
          <form onSubmit={sendMessage} className="p-4 bg-white border-t border-gray-200">
            <div className="flex gap-2">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type your message..."
                disabled={isLoading}
                className="text-sm border-gray-300 focus:border-blue-500"
              />
              <Button
                type="submit"
                disabled={isLoading || !input.trim()}
                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
                size="sm"
              >
                {isLoading ? <Loader size={16} className="animate-spin" /> : <Send size={16} />}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
