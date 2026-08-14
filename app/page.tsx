"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Request = {
  id: number;
  name: string;
  lot_number: string;
  supplier: string | null;
  requester: string | null;
  request_date: string;
  labeled_purity: number | null;
  analysis_info: string | null;
  analysis_purity: number | null;
  hplc_purity: number | null;
  result_status: string | null;
  analysis_completed_at: string | null;
  disposal_due_date: string | null;
  disposed_at: string | null;
  status: string;
};

/* =========================================
   날짜
========================================= */

function addFourMonths(dateString: string) {
  const date = new Date(dateString + "T00:00:00");

  date.setMonth(date.getMonth() + 4);

  return date.toISOString().split("T")[0];
}

function getYearMonth(dateString: string) {
  return dateString.substring(0, 7);
}

function getCurrentYearMonth() {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");

  return `${year}-${month}`;
}

/* =========================================
   상태
========================================= */

function getDisplayStatus(item: Request) {
  if (item.status === "DISPOSED") {
    return "폐기완료";
  }

  if (
    item.status === "COMPLETED" &&
    item.disposal_due_date
  ) {
    const currentMonth = getCurrentYearMonth();
    const disposalMonth = getYearMonth(
      item.disposal_due_date
    );

    if (currentMonth >= disposalMonth) {
      return "폐기예정";
    }
  }

  if (item.status === "COMPLETED") {
    return "분석완료";
  }

  return "분석대기";
}

/* =========================================
   메인
========================================= */

export default function Home() {
  const [requests, setRequests] = useState<Request[]>([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [showResultForm, setShowResultForm] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  /* 기본정보 */

  const [name, setName] = useState("");
  const [lotNumber, setLotNumber] = useState("");
  const [supplier, setSupplier] = useState("");
  const [requester, setRequester] = useState("");
  const [requestDate, setRequestDate] = useState("");
  const [labeledPurity, setLabeledPurity] = useState("");

  /* 분석결과 */

  const [analysisInfo, setAnalysisInfo] = useState("");
  const [analysisPurity, setAnalysisPurity] = useState("");
  const [hplcPurity, setHplcPurity] = useState("");
  const [resultStatus, setResultStatus] = useState("");

  const [message, setMessage] = useState("");

  /* =========================================
     데이터 불러오기
  ========================================= */

  useEffect(() => {
    loadRequests();
  }, []);

  async function loadRequests() {
    setLoading(true);

    const { data, error } = await supabase
      .from("analysis_requests")
      .select("*")
      .order("created_at", {
        ascending: false,
      });

    if (error) {
      setMessage("불러오기 실패: " + error.message);
    } else {
      setRequests(data || []);
    }

    setLoading(false);
  }

  /* =========================================
     기본정보 초기화
  ========================================= */

  function clearForm() {
    setName("");
    setLotNumber("");
    setSupplier("");
    setRequester("");
    setRequestDate("");
    setLabeledPurity("");

    setEditingId(null);
  }

  /* =========================================
     분석의뢰 저장 / 수정
  ========================================= */

  async function addRequest() {
    if (!name || !lotNumber || !requestDate) {
      setMessage(
        "이름, LOT 번호, 의뢰일자는 필수입니다."
      );
      return;
    }

    /* 수정 */

    if (editingId !== null) {
      const { error } = await supabase
        .from("analysis_requests")
        .update({
          name: name,
          lot_number: lotNumber,
          supplier: supplier || null,
          requester: requester || null,
          request_date: requestDate,
          labeled_purity: labeledPurity
            ? Number(labeledPurity)
            : null,
        })
        .eq("id", editingId);

      if (error) {
        setMessage(
          "수정 실패: " + error.message
        );
        return;
      }

      setMessage("분석의뢰가 수정되었습니다.");
    }

    /* 신규 저장 */

    else {
      const { error } = await supabase
        .from("analysis_requests")
        .insert({
          name: name,
          lot_number: lotNumber,
          supplier: supplier || null,
          requester: requester || null,
          request_date: requestDate,
          labeled_purity: labeledPurity
            ? Number(labeledPurity)
            : null,
          status: "PENDING",
        });

      if (error) {
        setMessage(
          "저장 실패: " + error.message
        );
        return;
      }

      setMessage(
        "분석의뢰가 저장되었습니다."
      );
    }

    clearForm();
    setShowForm(false);

    await loadRequests();
  }

  /* =========================================
     분석결과 창
  ========================================= */

  function openResultForm(id: number) {
    setSelectedId(id);

    setAnalysisInfo("");
    setAnalysisPurity("");
    setHplcPurity("");
    setResultStatus("");

    setShowResultForm(true);
    setShowForm(false);
    setMessage("");
  }

  /* =========================================
     분석완료
     
     의뢰일 + 4개월
  ========================================= */

  async function completeAnalysis() {
    if (selectedId === null) {
      return;
    }

    if (!analysisPurity || !hplcPurity) {
      setMessage(
        "분석순도와 HPLC순도를 입력해주세요."
      );
      return;
    }

    if (!resultStatus) {
      setMessage(
        "합격 또는 불합격을 선택해주세요."
      );
      return;
    }

    const selectedItem = requests.find(
      (item) => item.id === selectedId
    );

    if (!selectedItem) {
      setMessage(
        "분석의뢰 정보를 찾을 수 없습니다."
      );
      return;
    }

    /* 의뢰일 기준 4개월 후 */

    const disposalDate = addFourMonths(
      selectedItem.request_date
    );

    /* DB 저장 */

    const { error } = await supabase
      .from("analysis_requests")
      .update({
        analysis_info:
          analysisInfo || null,

        analysis_purity:
          Number(analysisPurity),

        hplc_purity:
          Number(hplcPurity),

        result_status:
          resultStatus,

        analysis_completed_at:
          new Date().toISOString(),

        disposal_due_date:
          disposalDate,

        status: "COMPLETED",
      })
      .eq("id", selectedId);

    if (error) {
      setMessage(
        "분석완료 처리 실패: " +
          error.message
      );
      return;
    }

    setShowResultForm(false);
    setSelectedId(null);

    setAnalysisInfo("");
    setAnalysisPurity("");
    setHplcPurity("");
    setResultStatus("");

    setMessage(
      `분석완료되었습니다. 폐기예정월은 ${getYearMonth(
        disposalDate
      )}입니다.`
    );

    await loadRequests();
  }

  /* =========================================
     폐기완료
  ========================================= */

  async function disposeRequest(id: number) {
    const ok = window.confirm(
      "정말 폐기완료 처리하시겠습니까?"
    );

    if (!ok) {
      return;
    }

    const { error } = await supabase
      .from("analysis_requests")
      .update({
        status: "DISPOSED",
        disposed_at:
          new Date().toISOString(),
      })
      .eq("id", id);

    if (error) {
      setMessage(
        "폐기 처리 실패: " +
          error.message
      );
      return;
    }

    setMessage(
      "폐기완료 처리되었습니다."
    );

    await loadRequests();
  }

  /* =========================================
     삭제
  ========================================= */

  async function deleteRequest(id: number) {
    const ok = window.confirm(
      "정말 이 분석의뢰를 삭제하시겠습니까?\n\n삭제하면 복구할 수 없습니다."
    );

    if (!ok) {
      return;
    }

    const { error } = await supabase
      .from("analysis_requests")
      .delete()
      .eq("id", id);

    if (error) {
      setMessage(
        "삭제 실패: " + error.message
      );
      return;
    }

    setMessage(
      "분석의뢰가 삭제되었습니다."
    );

    await loadRequests();
  }

  /* =========================================
     수정
  ========================================= */

  function openEditForm(item: Request) {
    setEditingId(item.id);

    setName(item.name);
    setLotNumber(item.lot_number);
    setSupplier(item.supplier || "");
    setRequester(item.requester || "");
    setRequestDate(item.request_date);

    setLabeledPurity(
      item.labeled_purity !== null
        ? String(item.labeled_purity)
        : ""
    );

    setShowForm(true);
    setShowResultForm(false);
    setMessage("");
  }

  /* =========================================
     복사
  ========================================= */

  function openCopyForm(item: Request) {
    setEditingId(null);

    setName(item.name);
    setLotNumber(item.lot_number);
    setSupplier(item.supplier || "");
    setRequester(item.requester || "");

    /* 복사 시 의뢰일자는 오늘 */

    setRequestDate(
      new Date()
        .toISOString()
        .split("T")[0]
    );

    setLabeledPurity(
      item.labeled_purity !== null
        ? String(item.labeled_purity)
        : ""
    );

    setShowForm(true);
    setShowResultForm(false);

    setMessage(
      "기존 의뢰 내용을 복사했습니다. 필요한 내용을 수정한 후 저장하세요."
    );
  }

  /* =========================================
     통계
  ========================================= */

  const pending = requests.filter(
    (item) =>
      getDisplayStatus(item) ===
      "분석대기"
  ).length;

  const completed = requests.filter(
    (item) =>
      getDisplayStatus(item) ===
      "분석완료"
  ).length;

  const disposal = requests.filter(
    (item) =>
      getDisplayStatus(item) ===
      "폐기예정"
  ).length;

  const disposed = requests.filter(
    (item) =>
      getDisplayStatus(item) ===
      "폐기완료"
  ).length;

  /* =========================================
     로딩
  ========================================= */

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-100">
        <p className="text-gray-600">
          데이터를 불러오는 중...
        </p>
      </main>
    );
  }

  /* =========================================
     화면
  ========================================= */

  return (
    <main className="min-h-screen bg-gray-100 text-gray-900">

      {/* 헤더 */}

      <header className="bg-blue-700 text-white shadow">
        <div className="mx-auto max-w-7xl px-6 py-5">

          <h1 className="text-2xl font-bold">
            🧪 선적전 검사
          </h1>

          <p className="mt-1 text-sm text-blue-100">
            분석 의뢰 및 폐기 일정 관리
          </p>

        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-8">

        {/* 통계 */}

        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">

          <Stat
            title="전체 의뢰"
            value={requests.length}
            color="blue"
          />

          <Stat
            title="분석대기"
            value={pending}
            color="yellow"
          />

          <Stat
            title="분석완료"
            value={completed}
            color="green"
          />

          <Stat
            title="폐기예정"
            value={disposal}
            color="red"
          />

          <Stat
            title="폐기완료"
            value={disposed}
            color="gray"
          />

        </div>

        {/* 제목 */}

        <div className="mt-8 flex items-center justify-between">

          <h2 className="text-xl font-bold">
            분석의뢰 목록
          </h2>

          <button
            onClick={() => {
              clearForm();
              setShowForm(!showForm);
              setShowResultForm(false);
              setMessage("");
            }}
            className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
          >
            + 분석의뢰 등록
          </button>

        </div>

        {/* 메시지 */}

        {message && (
          <div className="mt-4 rounded-lg border bg-white p-4 text-sm shadow">
            {message}
          </div>
        )}

        {/* =====================================
            등록 / 수정
        ===================================== */}

        {showForm && (
          <div className="mt-5 rounded-xl bg-white p-6 shadow">

            <h3 className="mb-5 text-lg font-bold">
              {editingId !== null
                ? "✏️ 분석의뢰 수정"
                : "➕ 새로운 분석의뢰"}
            </h3>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

              <Input
                label="이름 *"
                value={name}
                onChange={setName}
                placeholder="시료명"
              />

              <Input
                label="LOT 번호 *"
                value={lotNumber}
                onChange={setLotNumber}
                placeholder="LOT-000"
              />

              <Input
                label="공급처"
                value={supplier}
                onChange={setSupplier}
                placeholder="공급처"
              />

              <Input
                label="의뢰인"
                value={requester}
                onChange={setRequester}
                placeholder="의뢰인"
              />

              <Input
                label="의뢰일자 *"
                type="date"
                value={requestDate}
                onChange={setRequestDate}
              />

              <Input
                label="표기순도"
                value={labeledPurity}
                onChange={setLabeledPurity}
                placeholder="예: 99.0"
              />

            </div>

            <div className="mt-5 flex justify-end gap-2">

              <button
                onClick={() => {
                  clearForm();
                  setShowForm(false);
                }}
                className="rounded-lg bg-gray-200 px-5 py-3 hover:bg-gray-300"
              >
                취소
              </button>

              <button
                onClick={addRequest}
                className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700"
              >
                {editingId !== null
                  ? "수정완료"
                  : "저장"}
              </button>

            </div>

          </div>
        )}

        {/* =====================================
            분석결과
        ===================================== */}

        {showResultForm && (
          <div className="mt-5 rounded-xl border-2 border-green-400 bg-white p-6 shadow">

            <h3 className="mb-5 text-lg font-bold">
              🔬 분석결과 입력
            </h3>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">

              <Input
                label="분석정보"
                value={analysisInfo}
                onChange={setAnalysisInfo}
                placeholder="분석 내용"
              />

              <Input
                label="분석순도 *"
                value={analysisPurity}
                onChange={setAnalysisPurity}
                placeholder="예: 98.7"
              />

              <Input
                label="HPLC순도 *"
                value={hplcPurity}
                onChange={setHplcPurity}
                placeholder="예: 99.1"
              />

              {/* 합격 / 불합격 */}

              <div>
                <label className="mb-2 block text-sm font-medium">
                  판정 *
                </label>

                <select
                  value={resultStatus}
                  onChange={(e) =>
                    setResultStatus(
                      e.target.value
                    )
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
                >
                  <option value="">
                    선택하세요
                  </option>

                  <option value="합격">
                    합격
                  </option>

                  <option value="불합격">
                    불합격
                  </option>
                </select>
              </div>

            </div>

            <p className="mt-4 text-sm text-gray-500">
              ※ 폐기예정월은 분석완료일이 아니라
              <strong> 의뢰일 기준 4개월 후</strong>
              로 자동 계산됩니다.
            </p>

            <div className="mt-5 flex justify-end gap-2">

              <button
                onClick={() => {
                  setShowResultForm(false);
                  setSelectedId(null);
                }}
                className="rounded-lg bg-gray-200 px-5 py-3 hover:bg-gray-300"
              >
                취소
              </button>

              <button
                onClick={completeAnalysis}
                className="rounded-lg bg-green-600 px-6 py-3 font-semibold text-white hover:bg-green-700"
              >
                분석완료
              </button>

            </div>

          </div>
        )}

        {/* =====================================
            목록
        ===================================== */}

        <div className="mt-5 overflow-hidden rounded-xl bg-white shadow">

          <div className="overflow-x-auto">

            <table className="w-full min-w-[1550px] text-sm">

              <thead className="bg-gray-50">

                <tr className="border-b">

                  <th className="px-4 py-4 text-left">
                    상태
                  </th>

                  <th className="px-4 py-4 text-left">
                    이름
                  </th>

                  <th className="px-4 py-4 text-left">
                    LOT
                  </th>

                  <th className="px-4 py-4 text-left">
                    공급처
                  </th>

                  <th className="px-4 py-4 text-left">
                    의뢰인
                  </th>

                  <th className="px-4 py-4 text-left">
                    의뢰일자
                  </th>

                  <th className="px-4 py-4 text-left">
                    표기순도
                  </th>

                  <th className="px-4 py-4 text-left">
                    분석정보
                  </th>

                  <th className="px-4 py-4 text-left">
                    분석순도
                  </th>

                  <th className="px-4 py-4 text-left">
                    HPLC순도
                  </th>

                  <th className="px-4 py-4 text-left">
                    판정
                  </th>

                  <th className="px-4 py-4 text-left">
                    폐기예정월
                  </th>

                  <th className="px-4 py-4 text-left">
                    관리
                  </th>

                </tr>

              </thead>

              <tbody>

                {requests.map((item) => {

                  const status =
                    getDisplayStatus(item);

                  return (
                    <tr
                      key={item.id}
                      className="border-b hover:bg-gray-50"
                    >

                      {/* 상태 */}

                      <td className="px-4 py-4">
                        <Status
                          status={status}
                        />
                      </td>

                      {/* 이름 */}

                      <td className="px-4 py-4 font-medium">
                        {item.name}
                      </td>

                      {/* LOT */}

                      <td className="px-4 py-4">
                        {item.lot_number}
                      </td>

                      {/* 공급처 */}

                      <td className="px-4 py-4">
                        {item.supplier || "-"}
                      </td>

                      {/* 의뢰인 */}

                      <td className="px-4 py-4">
                        {item.requester || "-"}
                      </td>

                      {/* 의뢰일자 */}

                      <td className="px-4 py-4">
                        {item.request_date}
                      </td>

                      {/* 표기순도 */}

                      <td className="px-4 py-4">
                        {item.labeled_purity ?? "-"}
                      </td>

                      {/* 분석정보 */}

                      <td className="px-4 py-4">
                        {item.analysis_info || "-"}
                      </td>

                      {/* 분석순도 */}

                      <td className="px-4 py-4">
                        {item.analysis_purity ?? "-"}
                      </td>

                      {/* HPLC */}

                      <td className="px-4 py-4">
                        {item.hplc_purity ?? "-"}
                      </td>

                      {/* 판정 */}

                      <td className="px-4 py-4">

                        {item.result_status ===
                          "합격" && (
                          <span className="rounded-md bg-green-100 px-3 py-1 font-bold text-green-700">
                            합격
                          </span>
                        )}

                        {item.result_status ===
                          "불합격" && (
                          <span className="rounded-md bg-red-100 px-3 py-1 font-bold text-red-700">
                            불합격
                          </span>
                        )}

                        {!item.result_status &&
                          "-"}

                      </td>

                      {/* 폐기예정월 */}

                      <td className="px-4 py-4">

                        {item.disposal_due_date ? (

                          <span
                            className={
                              status ===
                              "폐기예정"
                                ? "rounded-md bg-red-100 px-3 py-1 font-bold text-red-700"
                                : "text-gray-700"
                            }
                          >
                            {getYearMonth(
                              item.disposal_due_date
                            )}
                          </span>

                        ) : (
                          "-"
                        )}

                      </td>

                      {/* 관리 */}

                      <td className="px-4 py-4">

                        <div className="flex flex-wrap gap-2">

                          {/* 분석결과 */}

                          {status ===
                            "분석대기" && (

                            <button
                              onClick={() =>
                                openResultForm(
                                  item.id
                                )
                              }
                              className="rounded bg-green-600 px-3 py-2 text-xs font-semibold text-white hover:bg-green-700"
                            >
                              분석결과
                            </button>

                          )}

                          {/* 복사 */}

                          <button
                            onClick={() =>
                              openCopyForm(item)
                            }
                            className="rounded bg-blue-500 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-600"
                          >
                            복사
                          </button>

                          {/* 수정 */}

                          <button
                            onClick={() =>
                              openEditForm(item)
                            }
                            className="rounded bg-orange-500 px-3 py-2 text-xs font-semibold text-white hover:bg-orange-600"
                          >
                            수정
                          </button>

                          {/* 삭제 */}

                          <button
                            onClick={() =>
                              deleteRequest(
                                item.id
                              )
                            }
                            className="rounded bg-gray-500 px-3 py-2 text-xs font-semibold text-white hover:bg-gray-600"
                          >
                            삭제
                          </button>

                          {/* 폐기 */}

                          {status ===
                            "폐기예정" && (

                            <button
                              onClick={() =>
                                disposeRequest(
                                  item.id
                                )
                              }
                              className="rounded bg-red-500 px-3 py-2 text-xs font-semibold text-white hover:bg-red-600"
                            >
                              폐기
                            </button>

                          )}

                          {/* 폐기완료 */}

                          {status ===
                            "폐기완료" && (

                            <span className="px-2 py-2 text-gray-400">
                              완료
                            </span>

                          )}

                          {/* 분석완료 */}

                          {status ===
                            "분석완료" && (

                            <span className="px-2 py-2 text-gray-400">
                              보관중
                            </span>

                          )}

                        </div>

                      </td>

                    </tr>
                  );
                })}

              </tbody>

            </table>

          </div>

          {requests.length === 0 && (
            <div className="p-10 text-center text-gray-500">
              등록된 분석의뢰가 없습니다.
            </div>
          )}

        </div>

      </div>

    </main>
  );
}

/* =========================================
   입력 컴포넌트
========================================= */

function Input({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <div>

      <label className="mb-2 block text-sm font-medium">
        {label}
      </label>

      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) =>
          onChange(e.target.value)
        }
        className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
      />

    </div>
  );
}

/* =========================================
   통계
========================================= */

function Stat({
  title,
  value,
  color,
}: {
  title: string;
  value: number;
  color: string;
}) {
  const colors: Record<
    string,
    string
  > = {
    blue: "border-blue-500",
    yellow: "border-yellow-500",
    green: "border-green-500",
    red: "border-red-500",
    gray: "border-gray-400",
  };

  return (
    <div
      className={`rounded-xl border-l-4 ${colors[color]} bg-white p-5 shadow`}
    >

      <p className="text-sm text-gray-500">
        {title}
      </p>

      <p className="mt-2 text-3xl font-bold">
        {value}
      </p>

    </div>
  );
}

/* =========================================
   상태 표시
========================================= */

function Status({
  status,
}: {
  status: string;
}) {
  const styles: Record<
    string,
    string
  > = {
    분석대기:
      "bg-yellow-100 text-yellow-700",

    분석완료:
      "bg-green-100 text-green-700",

    폐기예정:
      "bg-red-100 text-red-700",

    폐기완료:
      "bg-gray-100 text-gray-600",
  };

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold ${
        styles[status] ||
        "bg-gray-100 text-gray-600"
      }`}
    >
      {status}
    </span>
  );
}
