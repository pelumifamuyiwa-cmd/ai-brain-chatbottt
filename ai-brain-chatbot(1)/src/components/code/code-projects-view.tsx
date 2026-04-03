'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Code2,
  FolderOpen,
  Plus,
  Trash2,
  Upload,
  FileText,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Search,
  X,
  Copy,
  Check,
  ArrowLeft,
  Zap,
  BookOpen,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';

// ─── Types ───────────────────────────────────────────────────────────────────

interface CodeFile {
  id: string;
  fileName: string;
  filePath: string;
  language: string;
  fileSize: number;
  createdAt: string;
}

interface CodeProject {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  _count: { files: number };
  files?: CodeFile[];
}

interface ParsedInfo {
  fileName: string;
  language: string;
  functions: { name: string; params: string; description: string; code: string }[];
  components: { name: string; props: string; description: string }[];
  classes: { name: string; methods: string[]; description: string }[];
  variables: { name: string; type: string; value: string }[];
  imports: string[];
  htmlElements: { tag: string; id?: string; classes?: string }[];
  cssClasses: { name: string; properties: number; description: string }[];
  routes: { path: string; method: string; handler: string }[];
  summary: string;
}

const LANGUAGE_COLORS: Record<string, string> = {
  javascript: 'bg-yellow-100 text-yellow-800',
  typescript: 'bg-blue-100 text-blue-800',
  html: 'bg-orange-100 text-orange-800',
  css: 'bg-purple-100 text-purple-800',
  scss: 'bg-pink-100 text-pink-800',
  python: 'bg-green-100 text-green-800',
  json: 'bg-gray-100 text-gray-800',
  text: 'bg-gray-100 text-gray-800',
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// ─── Main Component ──────────────────────────────────────────────────────────

export function CodeProjectsView() {
  const [projects, setProjects] = useState<CodeProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState<CodeProject | null>(null);
  const [selectedFile, setSelectedFile] = useState<{ file: CodeFile; content: string; parsed: ParsedInfo; knowledgeCount: number } | null>(null);

  // New project dialog
  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');

  // Delete project dialog
  const [deleteProjectId, setDeleteProjectId] = useState<string | null>(null);

  // Delete file dialog
  const [deleteFileId, setDeleteFileId] = useState<string | null>(null);

  // Upload state
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadContent, setUploadContent] = useState('');
  const [uploadLanguage, setUploadLanguage] = useState('auto');
  const [uploadMode, setUploadMode] = useState<'single' | 'multi'>('single');
  const [uploading, setUploading] = useState(false);

  // Code ask
  const [codeQuestion, setCodeQuestion] = useState('');
  const [codeAnswer, setCodeAnswer] = useState('');
  const [asking, setAsking] = useState(false);

  // Reindex
  const [reindexing, setReindexing] = useState(false);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/code/projects');
      const data = await res.json();
      setProjects(data);
    } catch {
      toast.error('Failed to load projects');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const handleCreateProject = async () => {
    if (!newProjectName.trim()) {
      toast.error('Project name is required');
      return;
    }
    try {
      const res = await fetch('/api/code/project', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newProjectName.trim(), description: newProjectDesc.trim() || undefined }),
      });
      if (!res.ok) throw new Error('Failed');
      toast.success('Project created!');
      setShowNewProject(false);
      setNewProjectName('');
      setNewProjectDesc('');
      fetchProjects();
    } catch {
      toast.error('Failed to create project');
    }
  };

  const handleDeleteProject = async () => {
    if (!deleteProjectId) return;
    try {
      await fetch(`/api/code/project/${deleteProjectId}`, { method: 'DELETE' });
      toast.success('Project deleted');
      setDeleteProjectId(null);
      if (selectedProject?.id === deleteProjectId) {
        setSelectedProject(null);
        setSelectedFile(null);
      }
      fetchProjects();
    } catch {
      toast.error('Failed to delete project');
    }
  };

  const handleDeleteFile = async () => {
    if (!deleteFileId) return;
    try {
      await fetch(`/api/code/file/${deleteFileId}`, { method: 'DELETE' });
      toast.success('File deleted');
      setDeleteFileId(null);
      if (selectedFile?.file.id === deleteFileId) {
        setSelectedFile(null);
      }
      fetchProjects();
      if (selectedProject) {
        // Refresh project files
        const res = await fetch(`/api/code/project/${selectedProject.id}`);
        const data = await res.json();
        setSelectedProject(data);
      }
    } catch {
      toast.error('Failed to delete file');
    }
  };

  const handleSelectProject = async (project: CodeProject) => {
    try {
      const res = await fetch(`/api/code/project/${project.id}`);
      const data = await res.json();
      setSelectedProject(data);
      setSelectedFile(null);
      setCodeAnswer('');
    } catch {
      toast.error('Failed to load project');
    }
  };

  const handleSelectFile = async (file: CodeFile) => {
    try {
      const res = await fetch(`/api/code/file/${file.id}`);
      const data = await res.json();
      setSelectedFile({
        file: { ...file, fileSize: data.fileSize || file.fileSize },
        content: data.content,
        parsed: data.parsed,
        knowledgeCount: data.knowledgeCount,
      });
    } catch {
      toast.error('Failed to load file');
    }
  };

  const handleUpload = async () => {
    if (!selectedProject) return;
    if (!uploadFileName.trim() || !uploadContent.trim()) {
      toast.error('File name and content are required');
      return;
    }
    setUploading(true);
    try {
      let files: { fileName: string; content: string }[] = [];

      if (uploadMode === 'multi') {
        // Parse multiple files separated by === filename.ext ===
        const parts = uploadContent.split(/===\s*(.+?)\s*===/).filter(Boolean);
        for (let i = 0; i < parts.length; i += 2) {
          const fileName = parts[i]?.trim();
          const content = parts[i + 1]?.trim();
          if (fileName && content) {
            files.push({ fileName, content });
          }
        }
        if (files.length === 0) {
          toast.error('No valid file markers found. Use format: === filename.ext ===');
          setUploading(false);
          return;
        }
      } else {
        files = [{ fileName: uploadFileName.trim(), content: uploadContent.trim() }];
      }

      const res = await fetch('/api/code/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: selectedProject.id, files }),
      });

      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      toast.success(`Uploaded ${data.filesProcessed} file(s), created ${data.knowledgeEntriesCreated} knowledge entries!`);
      setUploadFileName('');
      setUploadContent('');
      handleSelectProject(selectedProject);
      fetchProjects();
    } catch {
      toast.error('Failed to upload file(s)');
    } finally {
      setUploading(false);
    }
  };

  const handleReindex = async () => {
    if (!selectedProject) return;
    setReindexing(true);
    try {
      const res = await fetch('/api/code/reindex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: selectedProject.id }),
      });
      const data = await res.json();
      toast.success(`Re-indexed ${data.filesProcessed} files, created ${data.knowledgeEntriesCreated} knowledge entries`);
      handleSelectProject(selectedProject);
    } catch {
      toast.error('Failed to reindex');
    } finally {
      setReindexing(false);
    }
  };

  const handleCodeAsk = async () => {
    if (!codeQuestion.trim()) return;
    setAsking(true);
    setCodeAnswer('Thinking...');
    try {
      const res = await fetch('/api/code/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: codeQuestion, projectId: selectedProject?.id }),
      });
      const data = await res.json();
      if (data.answer) {
        setCodeAnswer(data.answer);
      } else {
        setCodeAnswer(data.message || 'No relevant code found for your question.');
      }
    } catch {
      setCodeAnswer('Failed to get answer. Please try again.');
    } finally {
      setAsking(false);
    }
  };

  // ─── Render ────────────────────────────────────────────────────────────────

  // File Detail View
  if (selectedFile) {
    const { file, content, parsed, knowledgeCount } = selectedFile;
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="h-full overflow-y-auto"
      >
        <div className="max-w-6xl mx-auto p-6">
          {/* Header */}
          <div className="flex items-center gap-3 mb-6">
            <Button variant="ghost" size="sm" onClick={() => setSelectedFile(null)} className="gap-1.5">
              <ArrowLeft className="w-4 h-4" /> Back
            </Button>
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-emerald-600" />
              <h2 className="text-lg font-bold text-gray-800">{file.fileName}</h2>
              <Badge variant="secondary" className={LANGUAGE_COLORS[file.language] || LANGUAGE_COLORS.text}>
                {file.language}
              </Badge>
              <Badge variant="outline">{formatFileSize(file.fileSize)}</Badge>
            </div>
            <div className="ml-auto flex gap-2">
              <CopyCodeButton content={content} />
              <Button
                variant="ghost"
                size="sm"
                className="text-red-500 hover:text-red-600"
                onClick={() => setDeleteFileId(file.id)}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Summary */}
          {parsed.summary && (
            <Card className="mb-4">
              <CardContent className="p-4">
                <p className="text-sm text-gray-700">{parsed.summary}</p>
                <p className="text-xs text-gray-400 mt-2">
                  {knowledgeCount} knowledge entries generated from this file
                </p>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Code Viewer */}
            <Card className="lg:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-gray-600">Source Code</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="max-h-[600px]">
                  <pre className="p-4 text-sm font-mono text-gray-800 bg-slate-50 leading-relaxed whitespace-pre-wrap break-words">
                    <code>{content}</code>
                  </pre>
                </ScrollArea>
              </CardContent>
            </Card>

            {/* Parsed Info */}
            <div className="space-y-3">
              {/* Functions */}
              {parsed.functions.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-yellow-500" />
                      Functions ({parsed.functions.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-3 space-y-2 max-h-60 overflow-y-auto">
                    {parsed.functions.map((f, i) => (
                      <div key={i} className="bg-slate-50 rounded-lg p-2.5">
                        <p className="text-xs font-mono font-semibold text-emerald-700">{f.name}({f.params})</p>
                        <p className="text-xs text-gray-500 mt-0.5">{f.description}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Components */}
              {parsed.components.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-1.5">
                      <Code2 className="w-3.5 h-3.5 text-blue-500" />
                      Components ({parsed.components.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-3 space-y-2 max-h-40 overflow-y-auto">
                    {parsed.components.map((c, i) => (
                      <div key={i} className="bg-slate-50 rounded-lg p-2.5">
                        <p className="text-xs font-mono font-semibold text-blue-700">{c.name}</p>
                        <p className="text-xs text-gray-500 mt-0.5">Props: {c.props}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Classes */}
              {parsed.classes.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-1.5">
                      <FolderOpen className="w-3.5 h-3.5 text-purple-500" />
                      Classes ({parsed.classes.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-3 space-y-2 max-h-40 overflow-y-auto">
                    {parsed.classes.map((c, i) => (
                      <div key={i} className="bg-slate-50 rounded-lg p-2.5">
                        <p className="text-xs font-mono font-semibold text-purple-700">{c.name}</p>
                        <p className="text-xs text-gray-500 mt-0.5">{c.description}</p>
                        {c.methods.length > 0 && (
                          <div className="mt-1 space-y-0.5">
                            {c.methods.map((m, j) => (
                              <p key={j} className="text-[10px] text-gray-400 font-mono">• {m}</p>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* HTML Elements */}
              {parsed.htmlElements.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-1.5">
                      <Code2 className="w-3.5 h-3.5 text-orange-500" />
                      HTML Elements ({parsed.htmlElements.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-3 space-y-1 max-h-40 overflow-y-auto">
                    {parsed.htmlElements.slice(0, 20).map((el, i) => (
                      <p key={i} className="text-xs font-mono text-gray-600">
                        &lt;{el.tag}{el.id ? ` id="${el.id}"` : ''}{el.classes ? ` class="${el.classes}"` : ''}&gt;
                      </p>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* CSS Classes */}
              {parsed.cssClasses.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-1.5">
                      <Code2 className="w-3.5 h-3.5 text-pink-500" />
                      CSS Rules ({parsed.cssClasses.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-3 space-y-1 max-h-40 overflow-y-auto">
                    {parsed.cssClasses.slice(0, 20).map((cls, i) => (
                      <p key={i} className="text-xs font-mono text-gray-600">
                        {cls.name} <span className="text-gray-400">({cls.properties} props)</span>
                      </p>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Routes */}
              {parsed.routes.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-emerald-500" />
                      Routes ({parsed.routes.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-3 space-y-1">
                    {parsed.routes.map((r, i) => (
                      <p key={i} className="text-xs font-mono text-gray-600">
                        <Badge variant="outline" className="text-[10px] mr-1">{r.method}</Badge>
                        {r.path} → {r.handler}
                      </p>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Imports */}
              {parsed.imports.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-gray-600">Imports ({parsed.imports.length})</CardTitle>
                  </CardHeader>
                  <CardContent className="p-3 space-y-1 max-h-40 overflow-y-auto">
                    {parsed.imports.slice(0, 15).map((imp, i) => (
                      <p key={i} className="text-[10px] font-mono text-gray-500 break-all">{imp}</p>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Variables */}
              {parsed.variables.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-gray-600">Variables ({parsed.variables.length})</CardTitle>
                  </CardHeader>
                  <CardContent className="p-3 space-y-1 max-h-40 overflow-y-auto">
                    {parsed.variables.slice(0, 15).map((v, i) => (
                      <p key={i} className="text-[10px] font-mono text-gray-600">
                        <span className="text-emerald-600">{v.name}</span>: <span className="text-gray-400">{v.type}</span>
                      </p>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  // Project Detail View
  if (selectedProject) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="h-full overflow-y-auto"
      >
        <div className="max-w-5xl mx-auto p-6">
          {/* Header */}
          <div className="flex items-center gap-3 mb-6">
            <Button variant="ghost" size="sm" onClick={() => { setSelectedProject(null); setSelectedFile(null); }} className="gap-1.5">
              <ArrowLeft className="w-4 h-4" /> All Projects
            </Button>
            <div className="flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-emerald-600" />
              <h2 className="text-lg font-bold text-gray-800">{selectedProject.name}</h2>
              {selectedProject.description && (
                <span className="text-sm text-gray-400">— {selectedProject.description}</span>
              )}
            </div>
            <div className="ml-auto flex gap-2">
              <Button variant="outline" size="sm" onClick={handleReindex} disabled={reindexing} className="gap-1.5">
                <RefreshCw className={`w-3.5 h-3.5 ${reindexing ? 'animate-spin' : ''}`} />
                {reindexing ? 'Re-indexing...' : 'Re-index'}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-red-500 hover:text-red-600"
                onClick={() => setDeleteProjectId(selectedProject.id)}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <Tabs defaultValue="files" className="w-full">
            <TabsList className="mb-4">
              <TabsTrigger value="files" className="gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                Files ({selectedProject.files?.length || selectedProject._count.files})
              </TabsTrigger>
              <TabsTrigger value="upload" className="gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                Upload
              </TabsTrigger>
              <TabsTrigger value="ask" className="gap-1.5">
                <Search className="w-3.5 h-3.5" />
                Ask Code
              </TabsTrigger>
            </TabsList>

            {/* Files Tab */}
            <TabsContent value="files">
              {(selectedProject.files?.length || 0) === 0 ? (
                <div className="text-center py-12 text-gray-400">
                  <FolderOpen className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p className="text-sm">No files uploaded yet.</p>
                  <p className="text-xs mt-1">Switch to the Upload tab to add code files.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {(selectedProject.files || []).map((file) => (
                    <Card
                      key={file.id}
                      className="cursor-pointer hover:border-emerald-200 transition-colors"
                      onClick={() => handleSelectFile(file)}
                    >
                      <CardContent className="p-3 flex items-center justify-between">
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="w-4 h-4 text-gray-400 flex-shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-gray-800 truncate">{file.fileName}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <Badge variant="secondary" className={`text-[10px] ${LANGUAGE_COLORS[file.language] || LANGUAGE_COLORS.text}`}>
                                {file.language}
                              </Badge>
                              <span className="text-xs text-gray-400">{formatFileSize(file.fileSize)}</span>
                              <span className="text-xs text-gray-400">{formatDate(file.createdAt)}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-red-500 hover:text-red-600"
                            onClick={(e) => { e.stopPropagation(); setDeleteFileId(file.id); }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                          <ChevronRight className="w-4 h-4 text-gray-300" />
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Upload Tab */}
            <TabsContent value="upload">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Upload className="w-5 h-5 text-emerald-600" />
                    Upload Code Files
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Mode toggle */}
                  <div className="flex gap-2">
                    <Button
                      variant={uploadMode === 'single' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setUploadMode('single')}
                      className={uploadMode === 'single' ? 'bg-emerald-600' : ''}
                    >
                      Single File
                    </Button>
                    <Button
                      variant={uploadMode === 'multi' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setUploadMode('multi')}
                      className={uploadMode === 'multi' ? 'bg-emerald-600' : ''}
                    >
                      Multiple Files
                    </Button>
                  </div>

                  {uploadMode === 'single' ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <Label>File Name</Label>
                          <Input
                            value={uploadFileName}
                            onChange={(e) => setUploadFileName(e.target.value)}
                            placeholder="e.g., index.html"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Language</Label>
                          <Select value={uploadLanguage} onValueChange={setUploadLanguage}>
                            <SelectTrigger>
                              <SelectValue placeholder="Auto-detect" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="auto">Auto-detect</SelectItem>
                              <SelectItem value="javascript">JavaScript</SelectItem>
                              <SelectItem value="typescript">TypeScript</SelectItem>
                              <SelectItem value="html">HTML</SelectItem>
                              <SelectItem value="css">CSS</SelectItem>
                              <SelectItem value="scss">SCSS</SelectItem>
                              <SelectItem value="python">Python</SelectItem>
                              <SelectItem value="json">JSON</SelectItem>
                              <SelectItem value="text">Text</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div />
                      </div>
                      <div className="space-y-2">
                        <Label>Code Content</Label>
                        <Textarea
                          value={uploadContent}
                          onChange={(e) => setUploadContent(e.target.value)}
                          placeholder="Paste your code here..."
                          rows={12}
                          className="font-mono text-xs"
                        />
                      </div>
                    </>
                  ) : (
                    <div className="space-y-2">
                      <Label>Paste Multiple Files</Label>
                      <p className="text-xs text-gray-500">
                        Separate each file with <code className="bg-gray-100 px-1.5 py-0.5 rounded">=== filename.ext ===</code> markers
                      </p>
                      <div className="bg-gray-50 rounded-lg p-3 text-xs font-mono text-gray-600 mb-2">
                        <pre className="whitespace-pre-wrap">{`=== index.html ===
<html><body>Hello</body></html>

=== styles.css ===
body { color: red; }`}</pre>
                      </div>
                      <Textarea
                        value={uploadContent}
                        onChange={(e) => setUploadContent(e.target.value)}
                        placeholder="=== filename.html ===\n<html>...</html>\n\n=== style.css ===\nbody { ... }"
                        rows={14}
                        className="font-mono text-xs"
                      />
                    </div>
                  )}

                  <Button
                    onClick={handleUpload}
                    disabled={uploading}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                  >
                    <Upload className="w-4 h-4" />
                    {uploading ? 'Uploading & Indexing...' : 'Upload & Index'}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Ask Code Tab */}
            <TabsContent value="ask">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Search className="w-5 h-5 text-emerald-600" />
                    Ask About Your Code
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex gap-2">
                    <Input
                      value={codeQuestion}
                      onChange={(e) => setCodeQuestion(e.target.value)}
                      placeholder="e.g., What functions are in my code?"
                      className="flex-1"
                      onKeyDown={(e) => e.key === 'Enter' && handleCodeAsk()}
                    />
                    <Button
                      onClick={handleCodeAsk}
                      disabled={asking}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                    >
                      <Search className="w-4 h-4" />
                      Ask
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'What functions are in my code?',
                      'What components are there?',
                      'What classes are defined?',
                      'Explain my project structure',
                      'What HTML elements are used?',
                      'What routes/API endpoints exist?',
                    ].map((q) => (
                      <button
                        key={q}
                        onClick={() => { setCodeQuestion(q); }}
                        className="text-xs px-2.5 py-1.5 bg-emerald-50 text-emerald-700 rounded-full hover:bg-emerald-100 transition-colors"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                  {codeAnswer && (
                    <div className="bg-slate-50 rounded-lg p-4 text-sm text-gray-700 whitespace-pre-wrap max-h-96 overflow-y-auto">
                      {codeAnswer}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </motion.div>
    );
  }

  // Project List View
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="h-full overflow-y-auto"
    >
      <div className="max-w-5xl mx-auto p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
              <Code2 className="w-6 h-6 text-emerald-600" />
              Code Projects
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Upload and analyze your code files. AI Brain will learn from your codebase.
            </p>
          </div>
          <Button
            onClick={() => setShowNewProject(true)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
          >
            <Plus className="w-4 h-4" />
            New Project
          </Button>
        </div>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <div className="animate-pulse space-y-3">
                    <div className="h-4 bg-gray-200 rounded w-1/3" />
                    <div className="h-3 bg-gray-100 rounded w-2/3" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <FolderOpen className="w-16 h-16 mx-auto mb-4 opacity-50" />
            <p className="text-lg font-medium">No code projects yet</p>
            <p className="text-sm mt-1 mb-4">
              Create a project to start uploading and analyzing your code.
            </p>
            <Button
              onClick={() => setShowNewProject(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Create Your First Project
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projects.map((project) => (
              <Card
                key={project.id}
                className="cursor-pointer hover:border-emerald-200 hover:shadow-sm transition-all"
                onClick={() => handleSelectProject(project)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center flex-shrink-0">
                        <FolderOpen className="w-5 h-5 text-emerald-600" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-gray-800 truncate">{project.name}</h3>
                        {project.description && (
                          <p className="text-xs text-gray-500 mt-0.5 truncate">{project.description}</p>
                        )}
                        <div className="flex items-center gap-3 mt-2">
                          <Badge variant="secondary" className="text-xs">
                            <FileText className="w-3 h-3 mr-1" />
                            {project._count.files} file{project._count.files !== 1 ? 's' : ''}
                          </Badge>
                          <span className="text-xs text-gray-400">{formatDate(project.updatedAt)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-1 flex-shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-red-500 hover:text-red-600"
                        onClick={(e) => { e.stopPropagation(); setDeleteProjectId(project.id); }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                      <ChevronRight className="w-4 h-4 text-gray-300 mt-1" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* New Project Dialog */}
      <Dialog open={showNewProject} onOpenChange={setShowNewProject}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Project</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Project Name</Label>
              <Input
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder="e.g., My Website"
                onKeyDown={(e) => e.key === 'Enter' && handleCreateProject()}
              />
            </div>
            <div className="space-y-2">
              <Label>Description (optional)</Label>
              <Textarea
                value={newProjectDesc}
                onChange={(e) => setNewProjectDesc(e.target.value)}
                placeholder="Brief description of the project..."
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewProject(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateProject} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              Create Project
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Project Dialog */}
      <AlertDialog open={!!deleteProjectId} onOpenChange={() => setDeleteProjectId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Project</AlertDialogTitle>
            <AlertDialogDescription>
              This will delete the project, all its files, and all associated knowledge entries. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteProject} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete File Dialog */}
      <AlertDialog open={!!deleteFileId} onOpenChange={() => setDeleteFileId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete File</AlertDialogTitle>
            <AlertDialogDescription>
              This will delete the file and its associated knowledge entries. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteFile} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}

// ─── Copy Button ─────────────────────────────────────────────────────────────

function CopyCodeButton({ content }: { content: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Button variant="outline" size="sm" onClick={handleCopy} className="gap-1.5">
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? 'Copied!' : 'Copy'}
    </Button>
  );
}
