'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  GraduationCap,
  Upload,
  Zap,
  Plus,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';

interface TrainViewProps {
  categories: string[];
}

export function TrainView({ categories }: TrainViewProps) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [category, setCategory] = useState('general');
  const [keywords, setKeywords] = useState('');
  const [pattern, setPattern] = useState('');
  const [priority, setPriority] = useState([5]);
  const [submitting, setSubmitting] = useState(false);

  // Quick train
  const [quickQuestion, setQuickQuestion] = useState('');
  const [quickAnswer, setQuickAnswer] = useState('');

  // Bulk import
  const [bulkJson, setBulkJson] = useState('');
  const [importing, setImporting] = useState(false);

  const handleFullTrain = async () => {
    if (!question.trim() || !answer.trim() || !keywords.trim()) {
      toast.error('Please fill in question, answer, and keywords');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          answer,
          category,
          keywords,
          pattern: pattern || undefined,
          priority: priority[0],
        }),
      });
      if (!res.ok) throw new Error('Failed');
      toast.success('Knowledge entry added successfully!');
      setQuestion('');
      setAnswer('');
      setKeywords('');
      setPattern('');
      setPriority([5]);
    } catch {
      toast.error('Failed to add knowledge entry');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickTrain = async () => {
    if (!quickQuestion.trim() || !quickAnswer.trim()) {
      toast.error('Please fill in both question and answer');
      return;
    }
    setSubmitting(true);
    try {
      const keywords = quickQuestion
        .toLowerCase()
        .replace(/[^\w\s]/g, '')
        .split(/\s+/)
        .filter((w) => w.length > 3)
        .slice(0, 10)
        .join(',');

      const res = await fetch('/api/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: quickQuestion,
          answer: quickAnswer,
          category,
          keywords,
          priority: 5,
        }),
      });
      if (!res.ok) throw new Error('Failed');
      toast.success('Quick trained! Entry added.');
      setQuickQuestion('');
      setQuickAnswer('');
    } catch {
      toast.error('Failed to add entry');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkImport = async () => {
    if (!bulkJson.trim()) {
      toast.error('Please paste JSON data');
      return;
    }
    setImporting(true);
    try {
      const parsed = JSON.parse(bulkJson);
      const entries = Array.isArray(parsed) ? parsed : parsed.entries;
      if (!Array.isArray(entries)) throw new Error('Invalid format');

      const res = await fetch('/api/knowledge/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries }),
      });
      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      toast.success(`Successfully imported ${data.count} entries!`);
      setBulkJson('');
    } catch (e) {
      toast.error('Invalid JSON format. Expected an array of objects.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-emerald-600" />
            Train AI Brain
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Add new knowledge to make the AI smarter and more helpful.
          </p>
        </div>

        <Tabs defaultValue="full" className="w-full">
          <TabsList className="mb-4">
            <TabsTrigger value="full" className="gap-1.5">
              <GraduationCap className="w-3.5 h-3.5" />
              Full Training
            </TabsTrigger>
            <TabsTrigger value="quick" className="gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              Quick Train
            </TabsTrigger>
            <TabsTrigger value="bulk" className="gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              Bulk Import
            </TabsTrigger>
          </TabsList>

          {/* Full Training Tab */}
          <TabsContent value="full">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Add Knowledge Entry</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="question">Question / Pattern</Label>
                  <Textarea
                    id="question"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="e.g., What is machine learning?"
                    rows={2}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="answer">Answer</Label>
                  <Textarea
                    id="answer"
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    placeholder="Provide a detailed, helpful answer. Use **markdown** for formatting."
                    rows={4}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Category</Label>
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((cat) => (
                          <SelectItem key={cat} value={cat}>
                            {cat}
                          </SelectItem>
                        ))}
                        <SelectItem value="__new__">
                          <span className="flex items-center gap-1">
                            <Plus className="w-3 h-3" /> New category...
                          </span>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    {category === '__new__' && (
                      <Input
                        placeholder="Enter new category"
                        onChange={(e) => setCategory(e.target.value.toLowerCase())}
                        className="mt-2"
                      />
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="pattern">Regex Pattern (optional)</Label>
                    <Input
                      id="pattern"
                      value={pattern}
                      onChange={(e) => setPattern(e.target.value)}
                      placeholder="e.g., how.*weather.*today"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="keywords">
                    Keywords{' '}
                    <span className="text-xs text-gray-400">(comma separated)</span>
                  </Label>
                  <Input
                    id="keywords"
                    value={keywords}
                    onChange={(e) => setKeywords(e.target.value)}
                    placeholder="e.g., machine, learning, algorithm, data"
                  />
                  {keywords && (
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {keywords.split(',').map(
                        (kw, i) =>
                          kw.trim() && (
                            <Badge key={i} variant="secondary" className="text-xs">
                              {kw.trim()}
                            </Badge>
                          ),
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>
                    Priority: {priority[0]}{' '}
                    <span className="text-xs text-gray-400">
                      (higher = matched first)
                    </span>
                  </Label>
                  <Slider
                    value={priority}
                    onValueChange={setPriority}
                    min={1}
                    max={10}
                    step={1}
                    className="w-full"
                  />
                  <div className="flex justify-between text-xs text-gray-400">
                    <span>Low (1)</span>
                    <span>Medium (5)</span>
                    <span>High (10)</span>
                  </div>
                </div>

                <Button
                  onClick={handleFullTrain}
                  disabled={submitting}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {submitting ? 'Adding...' : 'Add Knowledge Entry'}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Quick Train Tab */}
          <TabsContent value="quick">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Zap className="w-5 h-5 text-yellow-500" />
                  Quick Train
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-gray-500">
                  Rapidly add Q&A pairs. Keywords are auto-generated from the question.
                </p>
                <div className="space-y-2">
                  <Label htmlFor="quickQ">Question</Label>
                  <Textarea
                    id="quickQ"
                    value={quickQuestion}
                    onChange={(e) => setQuickQuestion(e.target.value)}
                    placeholder="Type a question..."
                    rows={2}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="quickA">Answer</Label>
                  <Textarea
                    id="quickA"
                    value={quickAnswer}
                    onChange={(e) => setQuickAnswer(e.target.value)}
                    placeholder="Type the answer..."
                    rows={3}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  onClick={handleQuickTrain}
                  disabled={submitting}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {submitting ? 'Training...' : 'Quick Add'}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Bulk Import Tab */}
          <TabsContent value="bulk">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Upload className="w-5 h-5 text-blue-500" />
                  Bulk Import
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-gray-500">
                  Paste a JSON array of knowledge entries to import them all at once.
                </p>
                <div className="bg-gray-50 rounded-lg p-3 text-xs font-mono text-gray-600 space-y-1">
                  <p className="font-semibold text-gray-800">Expected format:</p>
                  <pre className="whitespace-pre-wrap">{`[
  {
    "question": "...",
    "answer": "...",
    "keywords": "keyword1, keyword2",
    "category": "general",
    "priority": 5
  }
]`}</pre>
                </div>
                <Textarea
                  value={bulkJson}
                  onChange={(e) => setBulkJson(e.target.value)}
                  placeholder='Paste JSON array here...'
                  rows={10}
                  className="font-mono text-xs"
                />
                <Button
                  onClick={handleBulkImport}
                  disabled={importing}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {importing ? 'Importing...' : 'Import Entries'}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </motion.div>
  );
}
