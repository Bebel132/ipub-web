// ...existing code...
/// <reference types="node" />
// ...existing code...

import { useQuery } from "@tanstack/react-query"
import { personService } from "../../services/personService"
import { type IPerson } from "../../interfaces/IPerson"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import EditModal from "../../components/modals/editModal"
import NewModal from "../../components/modals/newModal"
import DeleteModal from "../../components/modals/deleteModal"
import { cardService } from "../../services/cardService"
import toast from "react-hot-toast"
import { congregacoes } from "../../constants/personEnums"
import type { PrintJobResponse } from "../../interfaces/ICardJob"

const POLLING_INTERVAL = 2000
const MAX_POLLING_TIME = 120000 

const People = () => {
    const [search, setSearch] = useState('');
    const [selectedCongregation, setSelectedCongregation] = useState<string | null>(null);
    const [showOnlyOkStatus, setShowOnlyOkStatus] = useState(false);

    const [selectedPerson, setSelectedPerson] = useState<IPerson | undefined>()
    const [selectedIds, setSelectedIds] = useState<string[]>([])

    const [editOpen, setEditOpen] = useState(false)
    const handleCloseEdit = () => setEditOpen(false)

    const [newOpen, setNewOpen] = useState(false)
    const handleCloseNew = () => setNewOpen(false)

    const [deleteOpen, setDeleteOpen] = useState(false)
    const handleCloseDelete = () => setDeleteOpen(false)

    const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
    const [pdfProgress, setPdfProgress] = useState<number>(0);
    const pollingRef = useRef<NodeJS.Timeout | null>(null);
    const startTimeRef = useRef<number>(0);

    const { data, isLoading } =
    useQuery<IPerson[]>({
        queryKey: ['people'],
        queryFn: () => personService.get()
    })

    const people = useMemo(() => {
        if (!data) return []

        return data.filter((person) => {
            const normalizedStatus = person.status?.toLowerCase();
            const matchesStatus = !showOnlyOkStatus || normalizedStatus === 'ok' || normalizedStatus === 'ativo';
            const matchesSearch = person.nome.toLowerCase().includes(search.toLowerCase());
            const matchesCongregation = selectedCongregation ? person.congregacao === selectedCongregation : true;

            return matchesStatus && matchesSearch && matchesCongregation;
        })
    }, [data, search, selectedCongregation, showOnlyOkStatus])

    useEffect(() => {
        setSelectedIds([])
    }, [search, selectedCongregation, showOnlyOkStatus])

    useEffect(() => {
        return () => {
            if (pollingRef.current) {
                clearTimeout(pollingRef.current);
            }
        };
    }, []);

    const selectId = (id: string) => {
        if (selectedIds.includes(id)) {
            setSelectedIds(selectedIds.filter((selectedId) => selectedId !== id))
        } else {
            setSelectedIds([...selectedIds, id])
        }
    }

    const selectAll = () => {
        if (selectedIds.length === people.length) {
            setSelectedIds([])
        } else {
            setSelectedIds(people.map((person) => person.id))
        }
    }

    const isAllVisibleSelected = people.length > 0 && selectedIds.length === people.length

    const handlePrint = useCallback(async () => {
        if (selectedIds.length === 0) {
            toast.error("Selecione pelo menos uma pessoa.");
            return;
        }

        setIsGeneratingPdf(true);
        setPdfProgress(0);
        startTimeRef.current = Date.now();

        try {
            // 1. Inicia o job
            const job: PrintJobResponse = await cardService.print(selectedIds);

            // 2. Inicia o polling
            pollJobStatus(job.job_id);

        } catch (err: any) {
            const message = err.response?.data?.msg || err.response?.data?.error || "Erro ao gerar PDF";
            toast.error(message);
            setIsGeneratingPdf(false);
            setPdfProgress(0);
        }
    }, [selectedIds]);

    const pollJobStatus = useCallback((jobId: string) => {
        const check = async () => {
            // Timeout de segurança
            if (Date.now() - startTimeRef.current > MAX_POLLING_TIME) {
                toast.error("Tempo limite excedido. Tente novamente.");
                setIsGeneratingPdf(false);
                setPdfProgress(0);
                return;
            }

            try {
                const status = await cardService.checkStatus(jobId);
                
                // Atualiza progresso
                const progress = status.progress ?? 0;
                setPdfProgress(progress);
                
                if (status.status === "processing") {
                    // Continua polling
                    pollingRef.current = setTimeout(() => check(), POLLING_INTERVAL);
                    
                } else if (status.status === "ready") {
                    setPdfProgress(100);
                    
                    // PDF pronto! Faz o download
                    const blob = await cardService.download(jobId);
                    
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "cartoes.pdf";
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);

                    toast.success("PDF gerado com sucesso!");
                    setIsGeneratingPdf(false);
                    setPdfProgress(0);

                } else if (status.status === "error") {
                    toast.error("Erro ao gerar PDF: " + status.error);
                    setIsGeneratingPdf(false);
                    setPdfProgress(0);
                }

            } catch (err) {
                toast.error("Erro ao verificar status do PDF");
                setIsGeneratingPdf(false);
                setPdfProgress(0);
            }
        };

        check();
    }, []);

    return (
        <>
            <EditModal person={selectedPerson} open={editOpen} onClose={handleCloseEdit} />
            <NewModal open={newOpen} onClose={handleCloseNew} />
            <DeleteModal person={selectedPerson} open={deleteOpen} onClose={handleCloseDelete} />
            <div style={{
                display: "flex",
                gap: "0.5rem",
                width: "100%",
                justifyContent: "space-between",
                alignItems: "center", 
                marginTop: "1rem"
                }}
            >
                <div style={{ display: "flex", gap: "0.5rem" }}>
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Buscar..."
                        style={{ maxWidth: "500px", width: "300px", padding: "0.5rem" }}
                    />
                    <select
                        value={selectedCongregation || ''}
                        onChange={(e) => setSelectedCongregation(e.target.value || null)}
                        style={{ maxWidth: "200px", width: "100%", padding: "0.5rem" }}
                    >
                        <option value="">Todas as congregações</option>
                        {
                            Object.entries(congregacoes).map(([key, value]) => (
                                <option key={key} value={value}>{value}</option>
                            ))
                        }
                    </select>
                    <div>
                        <label htmlFor="ativo">Filtrar por status OK:</label>
                        <input
                            type="checkbox"
                            name="ativo"
                            id="ativo"
                            checked={showOnlyOkStatus}
                            onChange={(e) => setShowOnlyOkStatus(e.target.checked)}
                        />
                    </div>
                </div>
                <button style={{
                        backgroundColor: "#2f5fff",
                        padding: "0.5rem 1rem",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                        marginRight: "0.5rem",
                        color: "#fff"
                    }}
                    onClick={() => setNewOpen(true)}
                >
                    Novo irmão
                </button>
            </div>
            {
                isLoading ? <p>Carregando...</p> :
                <>
                    {selectedIds.length > 0 && (
                        <button
                            style={{
                                backgroundColor: isGeneratingPdf ? "#6b8cff" : "#2f5fff",
                                padding: "0.5rem 1rem",
                                border: "none",
                                borderRadius: "4px",
                                cursor: isGeneratingPdf ? "wait" : "pointer",
                                marginRight: "0.5rem",
                                color: "#fff",
                                width: "fit-content",
                                opacity: isGeneratingPdf ? 0.7 : 1,
                            }}
                            onClick={handlePrint}
                            disabled={isGeneratingPdf}
                        >
                            {!isGeneratingPdf ? (
                                <>
                                    <span>Imprimir ({selectedIds.length})</span>
                                </>
                            ) : (
                                <>
                                    <span>Imprimindo ({selectedIds.length})</span>
                                </>
                            )}
                        </button>
                    )}
                    {isGeneratingPdf && (
                        <div style={{
                            position: "fixed",
                            top: 0, left: 0, right: 0, bottom: 0,
                            backgroundColor: "rgba(0,0,0,0.5)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            zIndex: 9999,
                        }}>
                            <div style={{
                                background: "#fff",
                                padding: "2.5rem",
                                borderRadius: "12px",
                                textAlign: "center",
                                minWidth: "300px",
                                boxShadow: "0 10px 40px rgba(0,0,0,0.3)",
                            }}>
                                {/* Spinner */}
                                <div style={{
                                    width: "50px",
                                    height: "50px",
                                    border: "4px solid #e0e0e0",
                                    borderTop: "4px solid #2f5fff",
                                    borderRadius: "50%",
                                    animation: "spin 1s linear infinite",
                                    margin: "0 auto 1.5rem",
                                }} />

                                <h3 style={{ margin: "0 0 0.5rem", fontSize: "1.1rem" }}>
                                    Gerando PDF
                                </h3>

                                {/* Barra de progresso */}
                                <div style={{
                                    width: "100%",
                                    height: "8px",
                                    backgroundColor: "#e0e0e0",
                                    borderRadius: "4px",
                                    overflow: "hidden",
                                    marginBottom: "0.5rem",
                                }}>
                                    <div style={{
                                        width: `${pdfProgress}%`,
                                        height: "100%",
                                        backgroundColor: "#2f5fff",
                                        borderRadius: "4px",
                                        transition: "width 0.3s ease",
                                    }} />
                                </div>

                                {/* Porcentagem */}
                                <p style={{
                                    margin: 0,
                                    fontSize: "0.85rem",
                                    color: "#888",
                                    fontWeight: 500,
                                }}>
                                    {pdfProgress}%
                                </p>

                                <p style={{
                                    margin: "1rem 0 0",
                                    fontSize: "0.75rem",
                                    color: "#aaa",
                                }}>
                                    Isso pode levar alguns instantes <br/> dependendo da quantidade de cartões a serem gerados.
                                </p>
                            </div>
                        </div>
                    )}
                    <div style={{ 
                        width: "100%",
                        overflowX: "auto",
                        height: selectedIds.length > 0 ? "calc(100vh - 249px)" : "calc(100vh - 201px)",
                    }}>
                        <table>
                            <thead style={{
                                position: "sticky",
                                top: 0,
                                zIndex: 1,
                                backgroundColor: "#f0f0f0",
                            }}>
                                <tr>
                                    <th>
                                        <input
                                            type="checkbox"
                                            checked={isAllVisibleSelected}
                                            onChange={selectAll}
                                        />
                                    </th>
                                    <th>Nome</th>
                                    <th>Congregação</th>
                                    <th>Data de Nascimento</th>
                                    <th>Idade</th>
                                    <th>CPF</th>
                                    <th>Status</th>
                                    <th></th>
                                </tr>
                            </thead>
                            <tbody>
                                {people.map((person) => (
                                <tr key={person.id}>
                                    <td style={{ width: "30px", textAlign: "center" }}>
                                        <input
                                            type="checkbox"
                                            checked={selectedIds.includes(person.id)}
                                            onChange={() => selectId(person.id)}
                                        />
                                    </td>
                                    <td>{person.nome}</td>
                                    <td>{person.congregacao}</td>
                                    <td>{person.data_nascimento}</td>
                                    <td>{person.idade} anos</td>
                                    <td>{person.cpf}</td>
                                    <td>
                                        <div style={{
                                            backgroundColor: person.status === "Ok" ? "#28ff3a" : "#ff3c3c",
                                            color: "#fff",
                                            padding: "0.25rem 0.5rem",
                                            borderRadius: "4px",
                                            textAlign: "center",
                                            margin: "0 auto",
                                            width: "5rem"
                                        }}>
                                            {person.status}
                                        </div>
                                    </td>
                                    <td style={{ width: "150px", textAlign: "center" }}>
                                        <div style={{ 
                                            display: "flex", 
                                            gap: "0.5rem",
                                            width: "fit-content",
                                        }}>
                                            <button style={{
                                                backgroundColor: "#78ff83",
                                                padding: "0.5rem 1rem",
                                                border: "none",
                                                borderRadius: "4px",
                                                cursor: "pointer",
                                            }}
                                            onClick={() => {
                                                setSelectedPerson(person);
                                                setEditOpen(true);
                                            }}
                                            >
                                                Editar
                                            </button>
                                            <button style={{
                                                    backgroundColor: "#ff8383",
                                                    padding: "0.5rem 1rem",
                                                    border: "none",
                                                    borderRadius: "4px",
                                                    cursor: "pointer",
                                                }}
                                                onClick={() => {
                                                    setSelectedPerson(person);
                                                    setDeleteOpen(true);
                                                }}
                                            >
                                            Excluir
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            }
        </>
    )
}

export default People