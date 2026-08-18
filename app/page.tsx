"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

type Request = {
  id: number;
  name: string;
  lot_number: string;
  supplier: string | null;
  request_date: string;

  analysis_info: string | null;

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

  if (item.status === "COMPLETED" && item.disposal_due_date) {
    const currentMonth = getCurrentYearMonth();

    const disposalMonth = getYearMonth(item.disposal_due_date);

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
  /* =======================================
     데이터
  ======================================= */

  const [requests, setRequests] = useState<Request[]>([]);

  const [loading, setLoading] = useState(true);

  /* =======================================
     화면
  ======================================= */

  const [showForm, setShowForm] = useState(false);

  const [showResultForm, setShowResultForm] = useState(false);

  /* =======================================
     수정
  ======================================= */

  const [editingId, setEditingId] = useState<number | null>(null);

  /* =======================================
     분석결과 선택
  ======================================= */

  const [selectedId, setSelectedId] = useState<number | null>(null);

  /* =======================================
     기본정보
  ======================================= */

  const [name, setName] = useState("");

  const [lotNumber, setLotNumber] = useState("");

  const [supplier, setSupplier] = useState("");

  const [requestDate, setRequestDate] = useState("");

  /* =======================================
     비고
  ======================================= */

  const [analysisInfo, setAnalysisInfo] = useState("");

  /* =======================================
     합격 / 불합격
  ======================================= */

  const [resultStatus, setResultStatus] = useState("");

  /* =======================================
     메시지
  ======================================= */

  const [message, setMessage] = useState("");

  /* =======================================
     검색
  ======================================= */

  const [searchText, setSearchText] = useState("");

  const [searchField, setSearchField] = useState("name");

  /* =======================================
     필터
  ======================================= */

  const [statusFilter, setStatusFilter] = useState("all");

  const [resultFilter, setResultFilter] = useState("all");

  const [startDate, setStartDate] = useState("");

  const [endDate, setEndDate] = useState("");

  /* =======================================
     정렬
  ======================================= */

  const [sortOption, setSortOption] =
    useState("request-newest");

  /* =========================================
     처음 실행
  ========================================= */

  useEffect(() => {
    loadRequests();
  }, []);

  /* =========================================
     데이터 불러오기
  ========================================= */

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
      setRequests((data || []) as Request[]);
    }

    setLoading(false);
  }

  /* =========================================
     검색 / 필터 초기화
  ========================================= */

  function resetFilters() {
    setSearchField("name");

    setSearchText("");

    setStatusFilter("all");

    setResultFilter("all");

    setStartDate("");

    setEndDate("");

    setSortOption("request-newest");

    setMessage("");
  }

  /* =========================================
     폼 초기화
  ========================================= */

  function clearForm() {
    setName("");

    setLotNumber("");

    setSupplier("");

    setRequestDate("");

    setAnalysisInfo("");

    setEditingId(null);
  }

  /* =========================================
     신규 등록 / 수정
  ========================================= */

  async function addRequest() {
    if (!name || !lotNumber || !requestDate) {
      setMessage(
        "이름, LOT 번호, 의뢰일자는 필수입니다."
      );

      return;
    }

    /* =====================================
       수정
    ===================================== */

    if (editingId !== null) {
      const { error } = await supabase
        .from("analysis_requests")
        .update({
          name: name,

          lot_number: lotNumber,

          supplier: supplier || null,

          request_date: requestDate,

          analysis_info: analysisInfo || null,
        })
        .eq("id", editingId);

      if (error) {
        setMessage("수정 실패: " + error.message);

        return;
      }

      setMessage("분석의뢰가 수정되었습니다.");
    }

    /* =====================================
       신규 저장
    ===================================== */

    else {
      const { error } = await supabase
        .from("analysis_requests")
        .insert({
          name: name,

          lot_number: lotNumber,

          supplier: supplier || null,

          request_date: requestDate,

          analysis_info: analysisInfo || null,

          status: "PENDING",
        });

      if (error) {
        setMessage("저장 실패: " + error.message);

        return;
      }

      setMessage("분석의뢰가 저장되었습니다.");
    }

    clearForm();

    setShowForm(false);

    await loadRequests();
  }

  /* =========================================
     분석결과 입력창
  ========================================= */

  function openResultForm(id: number) {
    const selectedItem = requests.find(
      (item) => item.id === id
    );

    if (!selectedItem) {
      setMessage(
        "분석의뢰 정보를 찾을 수 없습니다."
      );

      return;
    }

    setSelectedId(id);

    setAnalysisInfo(
      selectedItem.analysis_info || ""
    );

    setResultStatus(
      selectedItem.result_status || ""
    );

    setShowResultForm(true);

    setShowForm(false);

    setMessage("");
  }

  /* =========================================
     분석완료
  ========================================= */

  async function completeAnalysis() {
    if (selectedId === null) {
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

    /*
     * 의뢰일 기준 4개월 후
     */

    const disposalDate = addFourMonths(
      selectedItem.request_date
    );

    const { error } = await supabase
      .from("analysis_requests")
      .update({
        analysis_info:
          analysisInfo || null,

        result_status: resultStatus,

        analysis_completed_at:
          new Date().toISOString(),

        disposal_due_date: disposalDate,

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
        "삭제 실패: " +
          error.message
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

    setRequestDate(item.request_date);

    setAnalysisInfo(
      item.analysis_info || ""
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

    setRequestDate(item.request_date);

    setAnalysisInfo(
      item.analysis_info || ""
    );

    setShowForm(true);

    setShowResultForm(false);

    setMessage(
      "기존 의뢰 내용을 복사했습니다. 필요한 내용을 수정한 후 저장하세요."
    );
  }

  /* =========================================
     검색 + 필터 + 정렬
  ========================================= */

  const filteredAndSortedRequests =
    useMemo(() => {
      const keyword =
        searchText.trim().toLowerCase();

      let result = requests.filter(
        (item) => {
          /* ================================
             검색
          ================================= */

          if (keyword) {
            let targetText = "";

            switch (searchField) {
              case "name":
                targetText = item.name;
                break;

              case "lot":
                targetText =
                  item.lot_number;
                break;

              case "supplier":
                targetText =
                  item.supplier || "";
                break;

              case "request_date":
                targetText =
                  item.request_date;
                break;

              case "note":
                targetText =
                  item.analysis_info || "";
                break;

              case "result":
                targetText =
                  item.result_status || "";
                break;

              case "status":
                targetText =
                  getDisplayStatus(item);
                break;

              case "all":
                targetText = [
                  item.name,
                  item.lot_number,
                  item.supplier || "",
                  item.request_date,
                  item.analysis_info || "",
                  item.result_status || "",
                  getDisplayStatus(item),
                ].join(" ");
                break;

              default:
                targetText = item.name;
            }

            if (
              !targetText
                .toLowerCase()
                .includes(keyword)
            ) {
              return false;
            }
          }

          /* ================================
             상태 필터
          ================================= */

          const displayStatus =
            getDisplayStatus(item);

          if (
            statusFilter !== "all" &&
            displayStatus !== statusFilter
          ) {
            return false;
          }

          /* ================================
             판정 필터
          ================================= */

          if (
            resultFilter !== "all" &&
            item.result_status !==
              resultFilter
          ) {
            return false;
          }

          /* ================================
             의뢰일자 범위
          ================================= */

          if (
            startDate &&
            item.request_date < startDate
          ) {
            return false;
          }

          if (
            endDate &&
            item.request_date > endDate
          ) {
            return false;
          }

          return true;
        }
      );

      /* =====================================
         정렬
      ===================================== */

      result.sort((a, b) => {
        switch (sortOption) {
          case "request-newest":
            return (
              new Date(
                b.request_date
              ).getTime() -
              new Date(
                a.request_date
              ).getTime()
            );

          case "request-oldest":
            return (
              new Date(
                a.request_date
              ).getTime() -
              new Date(
                b.request_date
              ).getTime()
            );

          case "name-asc":
            return a.name.localeCompare(
              b.name,
              "ko"
            );

          case "lot-asc":
            return a.lot_number.localeCompare(
              b.lot_number
            );

          case "status":
            return getDisplayStatus(
              a
            ).localeCompare(
              getDisplayStatus(b),
              "ko"
            );

          case "disposal-asc":
            return (
              new Date(
                a.disposal_due_date ||
                  "9999-12-31"
              ).getTime() -
              new Date(
                b.disposal_due_date ||
                  "9999-12-31"
              ).getTime()
            );

          case "disposal-desc":
            return (
              new Date(
                b.disposal_due_date ||
                  "0001-01-01"
              ).getTime() -
              new Date(
                a.disposal_due_date ||
                  "0001-01-01"
              ).getTime()
            );

          default:
            return 0;
        }
      });

      return result;
    }, [
      requests,
      searchText,
      searchField,
      statusFilter,
      resultFilter,
      startDate,
      endDate,
      sortOption,
    ]);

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
      <main className="flex min-h-screen items-center justify-center bg-[#f3f4f6]">
        <div className="rounded-lg border border-gray-200 bg-white px-8 py-6 shadow-sm">
          <p className="text-sm text-gray-600">
            데이터를 불러오는 중...
          </p>
        </div>
      </main>
    );
  }

  /* =========================================
     화면
  ========================================= */

  return (
    <main className="min-h-screen bg-[#f3f4f6] text-gray-800">

      {/* =====================================
          헤더
      ===================================== */}

      <header className="border-b border-gray-200 bg-white shadow-sm">

        <div className="mx-auto max-w-[1500px] px-5 py-3">

          <div>
            <h1 className="text-lg font-bold text-gray-800">
              선적전 검사
            </h1>

            <p className="text-xs text-gray-500">
              시료보관 및 폐기 일정 관리
            </p>
          </div>

        </div>

      </header>

      <div className="mx-auto max-w-[1500px] px-5 py-5">

        {/* =====================================
            통계
        ===================================== */}

        <div className="grid grid-cols-5 gap-3">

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

        {/* =====================================
            제목 + 등록
        ===================================== */}

        <div className="mt-5 flex items-center justify-between border-b border-gray-200 pb-3">

          <div>
            <h2 className="text-lg font-bold text-gray-800">
              시료보관 및 폐기 일정
            </h2>
          </div>

          <button
            onClick={() => {
              if (showForm) {
                clearForm();

                setShowForm(false);

                setMessage("");

                return;
              }

              clearForm();

              setShowForm(true);

              setShowResultForm(false);

              setMessage("");
            }}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            {showForm
              ? "× 등록창 닫기"
              : "+ 시료 등록"}
          </button>

        </div>

        {/* =====================================================
            검색 / 필터 영역

            중요:
            시료등록 또는 분석결과 입력창이 열려 있으면
            이 영역 자체가 사라집니다.
        ====================================================== */}

        {!showForm &&
          !showResultForm && (
            <div className="mt-4 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">

              {/* ===================================
                  검색
              =================================== */}

              <div className="px-4 py-4">

                <div className="mb-3 flex items-center gap-2">

                  <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-50 text-base">
                    🔍
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-gray-800">
                      검색
                    </h3>

                    <p className="text-[11px] text-gray-400">
                      원하는 항목을 선택하여
                      검색하세요.
                    </p>
                  </div>

                </div>

                <div className="grid grid-cols-[150px_1fr] gap-3">

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                      검색 항목
                    </label>

                    <select
                      value={searchField}
                      onChange={(e) => {
                        setSearchField(
                          e.target.value
                        );

                        setSearchText("");
                      }}
                      className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm outline-none focus:border-blue-500"
                    >

                      <option value="name">
                        이름
                      </option>

                      <option value="lot">
                        LOT 번호
                      </option>

                      <option value="supplier">
                        공급처
                      </option>

                      <option value="request_date">
                        의뢰일자
                      </option>

                      <option value="note">
                        비고
                      </option>

                      <option value="result">
                        판정
                      </option>

                      <option value="status">
                        상태
                      </option>

                      <option value="all">
                        전체
                      </option>

                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                      검색어
                    </label>

                    <div className="relative">

                      <input
                        type="text"
                        value={searchText}
                        onChange={(e) =>
                          setSearchText(
                            e.target.value
                          )
                        }
                        placeholder="검색어를 입력하세요"
                        className="h-10 w-full rounded-md border border-gray-300 px-3 pr-20 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-100"
                      />

                      {searchText && (
                        <button
                          onClick={() =>
                            setSearchText("")
                          }
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded bg-gray-100 px-2 py-1 text-xs text-gray-500 hover:bg-gray-200"
                        >
                          지우기
                        </button>
                      )}

                    </div>

                  </div>

                </div>

              </div>

              {/* ===================================
                  필터
              =================================== */}

              <div className="border-t border-gray-100 bg-[#fbfcfd] px-4 py-4">

                <div className="mb-3 flex items-center gap-2">

                  <div className="flex h-7 w-7 items-center justify-center rounded-md bg-gray-100 text-sm">
                    ⚙
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-gray-800">
                      필터
                    </h3>

                    <p className="text-[11px] text-gray-400">
                      상태, 판정, 의뢰기간으로
                      결과를 좁힐 수 있습니다.
                    </p>
                  </div>

                </div>

                <div className="grid grid-cols-[1fr_1fr_1.3fr] gap-3">

                  {/* 상태 */}

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                      상태
                    </label>

                    <select
                      value={statusFilter}
                      onChange={(e) =>
                        setStatusFilter(
                          e.target.value
                        )
                      }
                      className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm outline-none focus:border-blue-500"
                    >

                      <option value="all">
                        전체 상태
                      </option>

                      <option value="분석대기">
                        분석대기
                      </option>

                      <option value="분석완료">
                        분석완료
                      </option>

                      <option value="폐기예정">
                        폐기예정
                      </option>

                      <option value="폐기완료">
                        폐기완료
                      </option>

                    </select>

                  </div>

                  {/* 판정 */}

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                      판정
                    </label>

                    <select
                      value={resultFilter}
                      onChange={(e) =>
                        setResultFilter(
                          e.target.value
                        )
                      }
                      className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm outline-none focus:border-blue-500"
                    >

                      <option value="all">
                        전체 판정
                      </option>

                      <option value="합격">
                        합격
                      </option>

                      <option value="불합격">
                        불합격
                      </option>

                    </select>

                  </div>

                  {/* 의뢰일자 범위 */}

                  <div>

                    <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                      의뢰일자 범위
                    </label>

                    <div className="flex h-10 items-center gap-2 rounded-md border border-gray-300 bg-white px-2">

                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) =>
                          setStartDate(
                            e.target.value
                          )
                        }
                        className="h-8 flex-1 border-0 bg-transparent px-1 text-sm outline-none"
                      />

                      <span className="text-xs font-medium text-gray-400">
                        ~
                      </span>

                      <input
                        type="date"
                        value={endDate}
                        min={startDate || undefined}
                        onChange={(e) =>
                          setEndDate(
                            e.target.value
                          )
                        }
                        className="h-8 flex-1 border-0 bg-transparent px-1 text-sm outline-none"
                      />

                    </div>

                  </div>

                </div>

              </div>

              {/* ===================================
                  정렬
              =================================== */}

              <div className="border-t border-gray-200 px-4 py-4">

                <div className="flex items-end justify-between">

                  <div className="w-[240px]">

                    <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                      정렬
                    </label>

                    <select
                      value={sortOption}
                      onChange={(e) =>
                        setSortOption(
                          e.target.value
                        )
                      }
                      className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm outline-none focus:border-blue-500"
                    >

                      <option value="request-newest">
                        최신 의뢰일자순
                      </option>

                      <option value="request-oldest">
                        오래된 의뢰일자순
                      </option>

                      <option value="name-asc">
                        이름순
                      </option>

                      <option value="lot-asc">
                        LOT 번호순
                      </option>

                      <option value="status">
                        상태순
                      </option>

                      <option value="disposal-asc">
                        폐기예정월 빠른 순
                      </option>

                      <option value="disposal-desc">
                        폐기예정월 늦은 순
                      </option>

                    </select>

                  </div>

                  <button
                    onClick={resetFilters}
                    className="h-10 rounded-md border border-gray-300 bg-white px-5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                  >
                    ↻ 필터 초기화
                  </button>

                </div>

              </div>

              {/* ===================================
                  검색 결과
              =================================== */}

              <div className="flex items-center justify-between border-t border-gray-100 px-4 py-3 text-xs text-gray-500">

                <span>
                  전체{" "}
                  <strong className="text-gray-800">
                    {requests.length}
                  </strong>
                  건
                </span>

                <span>
                  검색 결과{" "}
                  <strong className="text-blue-600">
                    {
                      filteredAndSortedRequests.length
                    }
                  </strong>
                  건
                </span>

              </div>

            </div>
          )}

        {/* =====================================
            메시지
        ===================================== */}

        {message && (
          <div className="mt-3 rounded-lg border border-gray-200 bg-white p-3 text-sm shadow-sm">
            {message}
          </div>
        )}

        {/* =====================================
            등록 / 수정
        ===================================== */}

        {showForm && (
          <div className="mt-4 rounded-lg border border-blue-200 bg-white p-5 shadow-sm">

            <div className="mb-4 flex items-center justify-between border-b border-gray-100 pb-3">

              <div>

                <h3 className="text-base font-bold text-gray-800">

                  {editingId !== null
                    ? "✏️ 시료 정보 수정"
                    : "➕ 새로운 시료 등록"}

                </h3>

                <p className="mt-1 text-xs text-gray-400">
                  시료 정보를 입력해주세요.
                </p>

              </div>

              <button
                onClick={() => {
                  clearForm();

                  setShowForm(false);

                  setMessage("");
                }}
                className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-50"
              >
                닫기
              </button>

            </div>

            <div className="grid grid-cols-5 gap-3">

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
                label="의뢰일자 *"
                type="date"
                value={requestDate}
                onChange={setRequestDate}
              />

              <Input
                label="비고"
                value={analysisInfo}
                onChange={setAnalysisInfo}
                placeholder="비고"
              />

            </div>

            <div className="mt-5 flex justify-end gap-2">

              <button
                onClick={() => {
                  clearForm();

                  setShowForm(false);

                  setMessage("");
                }}
                className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-gray-600 hover:bg-gray-50"
              >
                취소
              </button>

              <button
                onClick={addRequest}
                className="rounded-md bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                {editingId !== null
                  ? "수정완료"
                  : "저장"}
              </button>

            </div>

          </div>
        )}

        {/* =====================================
            분석결과 입력
        ===================================== */}

        {showResultForm && (
          <div className="mt-4 rounded-lg border border-green-300 bg-white p-5 shadow-sm">

            <div className="mb-4 flex items-center justify-between border-b border-gray-100 pb-3">

              <div>

                <h3 className="text-base font-bold text-gray-800">
                  🔬 분석결과 입력
                </h3>

                <p className="mt-1 text-xs text-gray-400">
                  분석 결과와 비고를 입력해주세요.
                </p>

              </div>

              <button
                onClick={() => {
                  setShowResultForm(false);

                  setSelectedId(null);

                  setAnalysisInfo("");

                  setResultStatus("");

                  setMessage("");
                }}
                className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-50"
              >
                닫기
              </button>

            </div>

            <div className="grid grid-cols-2 gap-3">

              {/* 판정 */}

              <div>

                <label className="mb-2 block text-xs font-semibold text-gray-700">
                  판정 *
                </label>

                <select
                  value={resultStatus}
                  onChange={(e) =>
                    setResultStatus(
                      e.target.value
                    )
                  }
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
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

              {/* 비고 */}

              <Input
                label="비고"
                value={analysisInfo}
                onChange={setAnalysisInfo}
                placeholder="비고"
              />

            </div>

            <div className="mt-4 rounded-md bg-gray-50 p-3 text-xs leading-6 text-gray-500">

              ※ 의뢰 등록 때 입력한 비고가
              자동으로 표시됩니다.

              <br />

              ※ 필요하면 이 화면에서 비고를
              수정할 수 있습니다.

              <br />

              ※ 폐기예정월은 분석완료일이 아니라{" "}
              <strong className="text-gray-700">
                의뢰일 기준 4개월 후
              </strong>
              로 자동 계산됩니다.

            </div>

            <div className="mt-5 flex justify-end gap-2">

              <button
                onClick={() => {
                  setShowResultForm(false);

                  setSelectedId(null);

                  setAnalysisInfo("");

                  setResultStatus("");

                  setMessage("");
                }}
                className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-gray-600 hover:bg-gray-50"
              >
                취소
              </button>

              <button
                onClick={completeAnalysis}
                className="rounded-md bg-green-600 px-5 py-2 text-sm font-semibold text-white hover:bg-green-700"
              >
                분석완료
              </button>

            </div>

          </div>
        )}

        {/* =====================================
            목록
        ===================================== */}

        <div className="mt-4 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">

          <div className="overflow-x-auto">

            <table className="w-full min-w-[1200px] text-[13px]">

              {/* =================================
                  헤더
              ================================= */}

              <thead className="bg-[#eef2f7] text-gray-700">

                <tr className="border-b border-gray-300">

                  <th className="w-[100px] border-r border-gray-200 px-3 py-3 text-left font-semibold">
                    상태
                  </th>

                  <th className="w-[150px] border-r border-gray-200 px-3 py-3 text-left font-semibold">
                    이름
                  </th>

                  <th className="w-[150px] border-r border-gray-200 px-3 py-3 text-left font-semibold">
                    LOT
                  </th>

                  <th className="w-[150px] border-r border-gray-200 px-3 py-3 text-left font-semibold">
                    공급처
                  </th>

                  <th className="w-[120px] border-r border-gray-200 px-3 py-3 text-left font-semibold">
                    의뢰일자
                  </th>

                  <th className="w-[100px] border-r border-gray-200 px-3 py-3 text-left font-semibold">
                    판정
                  </th>

                  <th className="min-w-[250px] border-r border-gray-200 px-3 py-3 text-left font-semibold">
                    비고
                  </th>

                  <th className="w-[130px] border-r border-gray-200 px-3 py-3 text-left font-semibold">
                    폐기예정월
                  </th>

                  <th className="min-w-[280px] px-3 py-3 text-left font-semibold">
                    관리
                  </th>

                </tr>

              </thead>

              {/* =================================
                  내용
              ================================= */}

              <tbody>

                {filteredAndSortedRequests.map(
                  (item) => {

                    const status =
                      getDisplayStatus(item);

                    return (
                      <tr
                        key={item.id}
                        className="border-b border-gray-200 bg-white hover:bg-blue-50/40"
                      >

                        {/* 상태 */}

                        <td className="border-r border-gray-100 px-3 py-3">

                          <Status
                            status={status}
                          />

                        </td>

                        {/* 이름 */}

                        <td className="border-r border-gray-100 px-3 py-3">

                          <div className="font-semibold text-gray-800">
                            {item.name}
                          </div>

                        </td>

                        {/* LOT */}

                        <td className="border-r border-gray-100 px-3 py-3">

                          <span className="font-medium text-gray-700">
                            {item.lot_number}
                          </span>

                        </td>

                        {/* 공급처 */}

                        <td className="border-r border-gray-100 px-3 py-3">

                          {item.supplier || (
                            <span className="text-gray-400">
                              -
                            </span>
                          )}

                        </td>

                        {/* 의뢰일자 */}

                        <td className="border-r border-gray-100 px-3 py-3">
                          {item.request_date}
                        </td>

                        {/* 판정 */}

                        <td className="border-r border-gray-100 px-3 py-3">

                          {item.result_status ===
                            "합격" && (
                            <span className="inline-flex rounded-md border border-green-200 bg-green-50 px-2.5 py-1 text-xs font-bold text-green-700">
                              합격
                            </span>
                          )}

                          {item.result_status ===
                            "불합격" && (
                            <span className="inline-flex rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700">
                              불합격
                            </span>
                          )}

                          {!item.result_status && (
                            <span className="text-gray-400">
                              -
                            </span>
                          )}

                        </td>

                        {/* 비고 */}

                        <td className="max-w-[300px] border-r border-gray-100 px-3 py-3">

                          <div className="whitespace-pre-wrap break-words text-gray-700">
                            {item.analysis_info || (
                              <span className="text-gray-400">
                                -
                              </span>
                            )}
                          </div>

                        </td>

                        {/* 폐기예정월 */}

                        <td className="border-r border-gray-100 px-3 py-3">

                          {item.disposal_due_date ? (

                            <span
                              className={
                                status ===
                                "폐기예정"
                                  ? "inline-flex rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700"
                                  : "text-gray-700"
                              }
                            >
                              {getYearMonth(
                                item.disposal_due_date
                              )}
                            </span>

                          ) : (
                            <span className="text-gray-400">
                              -
                            </span>
                          )}

                        </td>

                        {/* 관리 */}

                        <td className="px-3 py-3">

                          <div className="flex flex-wrap gap-1.5">

                            {/* 분석결과 */}

                            {status ===
                              "분석대기" && (
                              <button
                                onClick={() =>
                                  openResultForm(
                                    item.id
                                  )
                                }
                                className="rounded-md border border-green-200 bg-green-50 px-2.5 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-100"
                              >
                                분석결과
                              </button>
                            )}

                            {/* 복사 */}

                            <button
                              onClick={() =>
                                openCopyForm(
                                  item
                                )
                              }
                              className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              복사
                            </button>

                            {/* 수정 */}

                            <button
                              onClick={() =>
                                openEditForm(
                                  item
                                )
                              }
                              className="rounded-md border border-orange-200 bg-orange-50 px-2.5 py-1.5 text-xs font-semibold text-orange-700 hover:bg-orange-100"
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
                              className="rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-100"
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
                                className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                              >
                                폐기
                              </button>
                            )}

                            {/* 분석완료 */}

                            {status ===
                              "분석완료" && (
                              <span className="px-2 py-1.5 text-xs text-gray-400">
                                보관중
                              </span>
                            )}

                            {/* 폐기완료 */}

                            {status ===
                              "폐기완료" && (
                              <span className="px-2 py-1.5 text-xs text-gray-400">
                                처리완료
                              </span>
                            )}

                          </div>

                        </td>

                      </tr>
                    );
                  }
                )}

              </tbody>

            </table>

          </div>

          {/* ===================================
              검색 결과 없음
          =================================== */}

          {filteredAndSortedRequests.length ===
            0 && (

            <div className="border-t border-gray-200 p-10 text-center">

              {searchText ||
              statusFilter !== "all" ||
              resultFilter !== "all" ||
              startDate ||
              endDate ? (
                <>
                  <p className="font-medium text-gray-600">
                    검색 결과가 없습니다.
                  </p>

                  <p className="mt-2 text-xs text-gray-400">
                    검색 조건을 변경하거나
                    필터를 초기화해보세요.
                  </p>
                </>
              ) : (
                <p className="text-sm text-gray-400">
                  등록된 분석의뢰가 없습니다.
                </p>
              )}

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

      <label className="mb-1.5 block text-xs font-semibold text-gray-700">
        {label}
      </label>

      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) =>
          onChange(e.target.value)
        }
        className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-blue-500 focus:ring-1 focus:ring-blue-100"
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
  const colors: Record<string, string> = {
    blue: "border-blue-500 text-blue-600",

    yellow:
      "border-yellow-500 text-yellow-600",

    green:
      "border-green-500 text-green-600",

    red: "border-red-500 text-red-600",

    gray:
      "border-gray-400 text-gray-600",
  };

  return (
    <div
      className={`rounded-lg border border-gray-200 border-l-4 ${
        colors[color]
      } bg-white px-4 py-3 shadow-sm`}
    >

      <div className="flex items-center justify-between">

        <p className="text-xs font-medium text-gray-500">
          {title}
        </p>

        <p className="text-xl font-bold">
          {value}
        </p>

      </div>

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
  const styles: Record<string, string> = {
    분석대기:
      "border border-yellow-200 bg-yellow-50 text-yellow-700",

    분석완료:
      "border border-green-200 bg-green-50 text-green-700",

    폐기예정:
      "border border-red-200 bg-red-50 text-red-700",

    폐기완료:
      "border border-gray-200 bg-gray-100 text-gray-600",
  };

  return (
    <span
      className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-semibold ${
        styles[status] ||
        "border border-gray-200 bg-gray-100 text-gray-600"
      }`}
    >
      {status}
    </span>
  );
}
