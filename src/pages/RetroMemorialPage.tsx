import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Archive,
  Book,
  Download,
  FileCode2,
  FileText,
  Film,
  GitCommitHorizontal,
  GitPullRequest,
  Music,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { EmptyState, ErrorBanner, LoadingState, MediaFrame } from '../components/ui/StateViews';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';
import { supabase } from '../lib/supabase';
import type { MemorialCategory, RetroMemorialContribution, RetroMemorialItem } from '../types/nostaltv';

const CATEGORIES: { id: 'all' | MemorialCategory; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'musica', label: 'Músicas' },
  { id: 'livro', label: 'Livros' },
  { id: 'arquivo', label: 'Arquivos' },
  { id: 'video', label: 'Vídeos' },
  { id: 'documento', label: 'Documentos' },
  { id: 'software', label: 'Software' },
];

async function computeFileSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function RetroMemorialPage() {
  const { user, supabaseConfigured } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [items, setItems] = useState<RetroMemorialItem[]>([]);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [category, setCategory] = useState<'all' | MemorialCategory>('all');
  const [query, setQuery] = useState('');

  // Selected item detail + commits
  const [selectedItem, setSelectedItem] = useState<RetroMemorialItem | null>(null);
  const [contributions, setContributions] = useState<RetroMemorialContribution[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // New item modal
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<MemorialCategory>('arquivo');
  const [newYear, setNewYear] = useState('');
  const [newOrigin, setNewOrigin] = useState('');
  const [newLicense, setNewLicense] = useState('Domínio Público / Preservação');
  const [newDescription, setNewDescription] = useState('');
  const [newExternalUrl, setNewExternalUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitFeedback, setSubmitFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Pull-request contribution form inside item detail
  const [prType, setPrType] = useState<'metadata_edit' | 'restoration' | 'transcription'>('restoration');
  const [prSummary, setPrSummary] = useState('');
  const [prNotes, setPrNotes] = useState('');
  const [prSending, setPrSending] = useState(false);
  const [prFeedback, setPrFeedback] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (category !== 'all') params.set('category', category);
      if (query.trim()) params.set('q', query.trim());
      const res = await apiRequest<{ configured: boolean; items: RetroMemorialItem[] }>(
        `/api/retromemorial?${params.toString()}`,
      );
      setConfigured(res.configured);
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar acervo RetroMemorial.');
    } finally {
      setLoading(false);
    }
  }, [category, query]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const openItemDetail = useCallback(
    async (itemId: string) => {
      setLoadingDetail(true);
      setPrFeedback(null);
      setSearchParams({ item: itemId });
      try {
        const res = await apiRequest<{ item: RetroMemorialItem; contributions: RetroMemorialContribution[] }>(
          `/api/retromemorial/${itemId}`,
        );
        setSelectedItem(res.item);
        setContributions(res.contributions);
      } catch {
        setSelectedItem(null);
        setContributions([]);
      } finally {
        setLoadingDetail(false);
      }
    },
    [setSearchParams],
  );

  useEffect(() => {
    const paramItem = searchParams.get('item');
    if (paramItem && !selectedItem) {
      openItemDetail(paramItem);
    }
  }, [searchParams, selectedItem, openItemDetail]);

  const handleSubmitNewItem = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitFeedback(null);

    try {
      let storagePath: string | null = null;
      let fileUrl: string | null = newExternalUrl.trim() || null;
      let fileSizeBytes: number | null = null;
      let mimeType: string | null = null;
      let checksum: string | null = null;

      if (selectedFile) {
        if (!supabase || !user) {
          throw new Error('Autenticação Supabase necessária para enviar arquivos ao armazenamento.');
        }
        checksum = await computeFileSha256(selectedFile);
        fileSizeBytes = selectedFile.size;
        mimeType = selectedFile.type || 'application/octet-stream';
        const safeName = selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `${user.id}/${Date.now()}_${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from('retromemorial-files')
          .upload(path, selectedFile, { upsert: false });

        if (uploadError) {
          throw new Error(`Falha no upload para o Storage: ${uploadError.message}`);
        }
        storagePath = path;
        const { data: publicData } = supabase.storage.from('retromemorial-files').getPublicUrl(path);
        fileUrl = publicData.publicUrl;
      }

      await apiRequest(
        '/api/retromemorial',
        {
          method: 'POST',
          body: JSON.stringify({
            title: newTitle,
            category: newCategory,
            era_year: newYear ? Number(newYear) : null,
            origin: newOrigin,
            license: newLicense,
            description: newDescription,
            storage_path: storagePath,
            file_url: fileUrl,
            file_size_bytes: fileSizeBytes,
            mime_type: mimeType,
            checksum_sha256: checksum,
          }),
        },
        true,
      );

      setSubmitFeedback({
        type: 'ok',
        msg: 'Submissão registrada com sucesso! Seu item entrou na fila de moderação do RetroMemorial.',
      });
      setNewTitle('');
      setNewYear('');
      setNewOrigin('');
      setNewDescription('');
      setNewExternalUrl('');
      setSelectedFile(null);
    } catch (err) {
      setSubmitFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Erro ao enviar submissão.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitContribution = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    setPrSending(true);
    setPrFeedback(null);
    try {
      await apiRequest(
        `/api/retromemorial/${selectedItem.id}/contributions`,
        {
          method: 'POST',
          body: JSON.stringify({
            change_type: prType,
            summary: prSummary,
            notes: prNotes,
          }),
        },
        true,
      );
      setPrSummary('');
      setPrNotes('');
      setPrFeedback('Contribuição enviada para revisão dos moderadores.');
    } catch (err) {
      setPrFeedback(err instanceof Error ? err.message : 'Falha ao enviar contribuição.');
    } finally {
      setPrSending(false);
    }
  };

  const renderCategoryIcon = (cat: MemorialCategory) => {
    switch (cat) {
      case 'musica':
        return Music;
      case 'livro':
        return Book;
      case 'video':
        return Film;
      case 'documento':
        return FileText;
      case 'software':
        return FileCode2;
      default:
        return Archive;
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Cabeçalho editorial com imagem do acervo */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch rounded-xl border border-slate-800/80 bg-[#0C1018] p-6 sm:p-8">
        <div className="lg:col-span-7 flex flex-col justify-center">
          <p className="text-xs font-medium text-blue-400">
            Repositório Histórico Colaborativo
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-50 text-balance">
            RetroMemorial
          </h1>
          <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-300 max-w-2xl">
            Biblioteca comunitária para preservação de músicas, livros, documentos, softwares e registros audiovisuais. Cada item mantém histórico versionado de contribuições e revisão antes da publicação.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setSubmitFeedback(null);
                  setShowSubmitModal(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Contribuir com novo arquivo
              </button>
            ) : (
              <Link
                to="/auth"
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 transition-colors"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                Entrar para contribuir
              </Link>
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="h-full min-h-[200px] overflow-hidden rounded-lg border border-slate-800">
            <MediaFrame
              src="/src/assets/images/nostaltv_memorial_desk_1796925188881.jpg"
              alt="Mesa de digitalização e preservação histórica RetroMemorial"
              fallbackTitle="Arquivo RetroMemorial"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* Filtros e busca */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#0D121B] p-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                category === cat.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar no acervo..."
            className="w-full rounded-lg border border-slate-800 bg-[#0D121B] pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {loading && <LoadingState rows={4} />}
      {error && <ErrorBanner message={error} onRetry={loadItems} />}

      {!loading && !error && items.length === 0 && (
        <EmptyState
          title={configured ? 'Nenhum registro aprovado encontrado' : 'Acervo aguardando configuração do Supabase'}
          description={
            configured
              ? 'Contribua com o primeiro item histórico ou ajuste os filtros de busca.'
              : 'Configure as variáveis do Supabase e o bucket retromemorial-files para armazenar itens preservados.'
          }
        />
      )}

      {/* Grid de itens + painel de detalhes estilo repositório */}
      {!loading && !error && items.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className={`${selectedItem ? 'lg:col-span-6' : 'lg:col-span-12'} grid grid-cols-1 ${selectedItem ? '' : 'md:grid-cols-2 lg:grid-cols-3'} gap-4`}>
            {items.map((item) => {
              const Icon = renderCategoryIcon(item.category);
              const isActive = selectedItem?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openItemDetail(item.id)}
                  className={`text-left rounded-xl border p-5 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-blue-500 bg-[#101827]'
                      : 'border-slate-800/90 bg-[#0D121B] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1.5 font-medium text-blue-400">
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {item.category}
                    </span>
                    <span className="font-mono">
                      {item.era_year ? item.era_year : 'Sem data'}
                    </span>
                  </div>
                  <h2 className="mt-2 font-display text-base font-semibold text-slate-100 line-clamp-1">
                    {item.title}
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-400 line-clamp-2">{item.description}</p>
                  <div className="mt-4 pt-3 border-t border-slate-800/70 flex items-center justify-between text-xs text-slate-500">
                    <span className="truncate">{item.origin || 'Origem não informada'}</span>
                    <span className="font-mono text-slate-400">
                      {item.checksum_sha256 ? `#${item.checksum_sha256.slice(0, 8)}` : 'Ver commits'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Painel de detalhe & Pull Requests */}
          {selectedItem && (
            <aside className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0C1018] p-6 space-y-6">
              <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <div className="text-xs font-mono text-blue-400">
                    {selectedItem.category} {selectedItem.era_year ? `· ${selectedItem.era_year}` : ''} · {selectedItem.license}
                  </div>
                  <h2 className="mt-1 font-display text-xl font-bold text-slate-100">
                    {selectedItem.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedItem(null);
                    setSearchParams({});
                  }}
                  aria-label="Fechar detalhes"
                  className="rounded-lg border border-slate-800 p-2 text-slate-400 hover:text-slate-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {loadingDetail ? (
                <LoadingState rows={2} />
              ) : (
                <>
                  <p className="text-sm leading-relaxed text-slate-300 whitespace-pre-line">
                    {selectedItem.description}
                  </p>

                  {selectedItem.checksum_sha256 && (
                    <div className="rounded-lg border border-slate-800 bg-[#080B11] px-3.5 py-2.5 text-xs font-mono text-slate-400 break-all">
                      SHA-256: {selectedItem.checksum_sha256}
                    </div>
                  )}

                  {selectedItem.file_url && (
                    <a
                      href={selectedItem.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      Acessar arquivo preservado
                    </a>
                  )}

                  {/* Histórico de Commits / Contribuições */}
                  <div className="border-t border-slate-800 pt-5 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                      <GitCommitHorizontal className="h-4 w-4 text-blue-400" aria-hidden="true" />
                      Histórico de Contribuições ({contributions.length})
                    </div>
                    {contributions.length === 0 ? (
                      <p className="text-xs text-slate-400">Nenhuma contribuição mesclada registrada.</p>
                    ) : (
                      <div className="divide-y divide-slate-800/70">
                        {contributions.map((c) => (
                          <div key={c.id} className="py-2.5 text-xs flex items-start justify-between gap-3">
                            <div>
                              <p className="font-medium text-slate-200">{c.summary}</p>
                              <p className="text-slate-400 mt-0.5">
                                {c.profiles?.full_name || c.profiles?.email || 'Colaborador'} · {c.change_type}
                              </p>
                            </div>
                            <span className="font-mono text-blue-400 shrink-0">#{c.commit_hash}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Propor contribuição estilo Pull Request */}
                  <div className="border-t border-slate-800 pt-5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-100 mb-3">
                      <GitPullRequest className="h-4 w-4 text-blue-400" aria-hidden="true" />
                      Propor Contribuição (Revisão Comunitária)
                    </div>
                    {!user ? (
                      <p className="text-xs text-slate-400">
                        <Link to="/auth" className="text-blue-400 hover:underline">
                          Entre em sua conta
                        </Link>{' '}
                        para propor restaurações, transcrições ou melhorias de metadados.
                      </p>
                    ) : (
                      <form onSubmit={handleSubmitContribution} className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <select
                            value={prType}
                            onChange={(e) => setPrType(e.target.value as typeof prType)}
                            className="rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-xs text-slate-200"
                          >
                            <option value="restoration">Restauração / Limpeza</option>
                            <option value="transcription">Transcrição / Legenda</option>
                            <option value="metadata_edit">Correção de Metadados</option>
                          </select>
                          <input
                            type="text"
                            required
                            value={prSummary}
                            onChange={(e) => setPrSummary(e.target.value)}
                            placeholder="Resumo curto da alteração"
                            className="rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
                          />
                        </div>
                        <textarea
                          rows={2}
                          value={prNotes}
                          onChange={(e) => setPrNotes(e.target.value)}
                          placeholder="Detalhe a fonte, método de restauração ou correção proposta..."
                          className="w-full rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
                        />
                        <button
                          type="submit"
                          disabled={prSending}
                          className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
                        >
                          {prSending ? 'Enviando...' : 'Enviar contribuição para moderação'}
                        </button>
                        {prFeedback && <p className="text-xs text-blue-300">{prFeedback}</p>}
                      </form>
                    )}
                  </div>
                </>
              )}
            </aside>
          )}
        </div>
      )}

      {/* Modal de nova submissão */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-xl rounded-xl border border-slate-800 bg-[#0C1018] p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <h2 className="font-display text-lg font-semibold text-slate-100">
                Nova Submissão ao RetroMemorial
              </h2>
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:text-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitNewItem} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Título do item *</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-[#080B11] px-3.5 py-2 text-sm text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Categoria *</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as MemorialCategory)}
                    className="w-full rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                  >
                    {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Ano aproximado</label>
                  <input
                    type="number"
                    min={1800}
                    max={2100}
                    value={newYear}
                    onChange={(e) => setNewYear(e.target.value)}
                    placeholder="Ex: 1994"
                    className="w-full rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Origem / Acervo</label>
                  <input
                    type="text"
                    value={newOrigin}
                    onChange={(e) => setNewOrigin(e.target.value)}
                    placeholder="Ex: Acervo Municipal"
                    className="w-full rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-sm text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Descrição histórica e técnica *</label>
                <textarea
                  rows={3}
                  required
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-[#080B11] px-3.5 py-2 text-sm text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Licença / Direitos</label>
                <input
                  type="text"
                  value={newLicense}
                  onChange={(e) => setNewLicense(e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-[#080B11] px-3.5 py-2 text-sm text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Enviar arquivo para Supabase Storage (opcional)
                </label>
                <input
                  type="file"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  disabled={!supabaseConfigured}
                  className="w-full rounded-lg border border-slate-800 bg-[#080B11] px-3 py-2 text-xs text-slate-300 file:mr-3 file:rounded-md file:border-0 file:bg-blue-600 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Ou URL externa do arquivo (HTTP/HTTPS)
                </label>
                <input
                  type="url"
                  value={newExternalUrl}
                  onChange={(e) => setNewExternalUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-slate-800 bg-[#080B11] px-3.5 py-2 text-sm text-slate-100"
                />
              </div>

              {submitFeedback && (
                <p
                  className={`text-xs rounded-lg border px-3 py-2 ${
                    submitFeedback.type === 'ok'
                      ? 'border-blue-800 bg-blue-950/40 text-blue-200'
                      : 'border-red-900 bg-red-950/40 text-red-200'
                  }`}
                >
                  {submitFeedback.msg}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSubmitModal(false)}
                  className="rounded-lg border border-slate-800 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Enviando...' : 'Enviar para moderação'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
