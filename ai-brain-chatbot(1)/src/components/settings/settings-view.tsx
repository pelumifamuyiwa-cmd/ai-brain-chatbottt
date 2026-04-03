'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Settings, Save, Code2, Copy, Check, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { toast } from 'sonner';

export function SettingsView() {
  const [aiName, setAiName] = useState('AI Brain');
  const [aiPersonality, setAiPersonality] = useState('');
  const [confidenceThreshold, setConfidenceThreshold] = useState([0.3]);
  const [fallbackMessages, setFallbackMessages] = useState('');
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Embed widget state
  const [embedConfig, setEmbedConfig] = useState<{ widgetUrl: string; scriptTag: string; serverUrl: string } | null>(null);
  const [embedTitle, setEmbedTitle] = useState('AI Brain');
  const [embedColor, setEmbedColor] = useState('#10b981');
  const [embedCopied, setEmbedCopied] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await fetch('/api/settings');
        const data = await res.json();
        setAiName(data.ai_name || 'AI Brain');
        setAiPersonality(data.ai_personality || '');
        setConfidenceThreshold([parseFloat(data.confidence_threshold || '0.3')]);
        setFallbackMessages(
          data.fallback_messages
            ? data.fallback_messages.split('|||').join('\n')
            : '',
        );
        setWelcomeMessage(data.welcome_message || '');
      } catch {
        // silent
      }
      setLoaded(true);
    };
    fetchSettings();

    // Fetch embed config
    fetch('/api/embed/config')
      .then(r => r.json())
      .then(setEmbedConfig)
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ai_name: aiName,
          ai_personality: aiPersonality,
          confidence_threshold: confidenceThreshold[0].toString(),
          fallback_messages: fallbackMessages.split('\n').filter(Boolean).join('|||'),
          welcome_message: welcomeMessage,
        }),
      });
      if (!res.ok) throw new Error('Failed');
      toast.success('Settings saved successfully!');
    } catch {
      toast.error('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const getEmbedScript = () => {
    const serverUrl = embedConfig?.serverUrl || window.location.origin;
    return `<script src="${serverUrl}/embed.js" data-bot-title="${embedTitle}" data-color="${embedColor}"></script>`;
  };

  const handleCopyEmbed = async () => {
    try {
      await navigator.clipboard.writeText(getEmbedScript());
      setEmbedCopied(true);
      setTimeout(() => setEmbedCopied(false), 2000);
      toast.success('Embed script copied!');
    } catch {
      toast.error('Failed to copy');
    }
  };

  if (!loaded) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-pulse text-gray-400">Loading settings...</div>
      </div>
    );
  }

  const widgetUrl = embedConfig?.widgetUrl || `${window.location.origin}/embed`;
  const previewUrl = `${widgetUrl}?title=${encodeURIComponent(embedTitle)}&color=${encodeURIComponent(embedColor)}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="h-full overflow-y-auto"
    >
      <div className="max-w-3xl mx-auto p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <Settings className="w-6 h-6 text-emerald-600" />
            Settings
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Configure your AI Brain&apos;s personality and behavior.
          </p>
        </div>

        <div className="space-y-4">
          {/* AI Name */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">AI Identity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="aiName">AI Name</Label>
                <Input
                  id="aiName"
                  value={aiName}
                  onChange={(e) => setAiName(e.target.value)}
                  placeholder="AI Brain"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="aiPersonality">Personality Description</Label>
                <Textarea
                  id="aiPersonality"
                  value={aiPersonality}
                  onChange={(e) => setAiPersonality(e.target.value)}
                  placeholder="Describe the AI's personality and communication style..."
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>

          {/* Confidence Threshold */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Confidence Threshold</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-500 mb-3">
                The minimum confidence score needed before the AI gives a direct answer.
                Lower values mean the AI will attempt to answer more questions.
              </p>
              <div className="space-y-3">
                <Slider
                  value={confidenceThreshold}
                  onValueChange={setConfidenceThreshold}
                  min={0}
                  max={1}
                  step={0.05}
                />
                <div className="flex justify-between text-xs text-gray-400">
                  <span>More answers (0.0)</span>
                  <span className="font-medium text-emerald-600">
                    {confidenceThreshold[0].toFixed(2)}
                  </span>
                  <span>Fewer answers (1.0)</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Welcome Message */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Welcome Message</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-500 mb-3">
                This message is shown when a user starts a new conversation.
              </p>
              <Textarea
                value={welcomeMessage}
                onChange={(e) => setWelcomeMessage(e.target.value)}
                placeholder="Hello! I'm your AI Brain assistant..."
                rows={3}
              />
            </CardContent>
          </Card>

          {/* Fallback Messages */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Fallback Messages</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-500 mb-3">
                Messages shown when the AI cannot find a good match. One per line.
              </p>
              <Textarea
                value={fallbackMessages}
                onChange={(e) => setFallbackMessages(e.target.value)}
                placeholder={"I'm not sure I understand that question.\nTry asking about a specific topic.\nHelp me learn by training me!"}
                rows={5}
              />
            </CardContent>
          </Card>

          {/* Embed Widget */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Code2 className="w-5 h-5 text-emerald-600" />
                Embed Widget
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-gray-500">
                Add a chat widget to any website by pasting this script tag into your HTML.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Bot Title</Label>
                  <Input
                    value={embedTitle}
                    onChange={(e) => setEmbedTitle(e.target.value)}
                    placeholder="AI Brain"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Accent Color</Label>
                  <div className="flex gap-2">
                    <Input
                      type="color"
                      value={embedColor}
                      onChange={(e) => setEmbedColor(e.target.value)}
                      className="w-12 h-9 p-1 cursor-pointer"
                    />
                    <Input
                      value={embedColor}
                      onChange={(e) => setEmbedColor(e.target.value)}
                      className="flex-1"
                      placeholder="#10b981"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Embed Script Tag</Label>
                <div className="relative">
                  <pre className="bg-slate-900 text-emerald-400 p-4 rounded-lg text-xs font-mono overflow-x-auto whitespace-pre-wrap break-all">
                    {getEmbedScript()}
                  </pre>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="absolute top-2 right-2 h-7 bg-slate-800 hover:bg-slate-700 text-white"
                    onClick={handleCopyEmbed}
                  >
                    {embedCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Instructions</Label>
                <ol className="text-xs text-gray-600 space-y-1 list-decimal list-inside">
                  <li>Copy the script tag above</li>
                  <li>Paste it into your website&apos;s HTML, just before the closing <code className="bg-gray-100 px-1 rounded">&lt;/body&gt;</code> tag</li>
                  <li>Customize the <code className="bg-gray-100 px-1 rounded">data-bot-title</code> and <code className="bg-gray-100 px-1 rounded">data-color</code> attributes</li>
                  <li>Set <code className="bg-gray-100 px-1 rounded">data-server</code> to your server URL if different from the script src</li>
                </ol>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Widget Preview</Label>
                  <Button variant="outline" size="sm" asChild>
                    <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="gap-1.5">
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Full Preview
                    </a>
                  </Button>
                </div>
                <div className="border border-gray-200 rounded-lg overflow-hidden bg-gray-50">
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 border-b border-gray-200">
                    <div className="w-2 h-2 rounded-full bg-red-400" />
                    <div className="w-2 h-2 rounded-full bg-yellow-400" />
                    <div className="w-2 h-2 rounded-full bg-green-400" />
                    <span className="text-xs text-gray-400 ml-2">{widgetUrl}</span>
                  </div>
                  <iframe
                    src={previewUrl}
                    className="w-full h-80 border-0"
                    title="Widget Preview"
                    sandbox="allow-scripts"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Save Button */}
          <Button
            onClick={handleSave}
            disabled={saving}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
            size="lg"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </Button>
        </div>
      </div>
    </motion.div>
  );
}
