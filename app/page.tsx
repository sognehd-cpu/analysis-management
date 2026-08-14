"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

type Request = {
  id: number;
  name: string;
  lot_number: string;
  supplier: string | null;
  request_date: string;

  // 기존 analysis_info 컬럼을 "비고"로 사용
  analysis_info: string | null;

  // 합격 / 불합격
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
  const date = new Date(
    dateString + "T00:00:00"
  );

  date.setMonth(
    date.getMonth() + 4
  );

  return date
    .toISOString()
    .split("T")[0];
}

function getYearMonth(dateString: string) {
  return dateString.substring(
    0,
    7
  );
}

function getCurrentYearMonth() {
  const today = new Date();

  const year =
    today.getFullYear();

  const month = String(
    today.getMonth() + 1
  ).padStart(2, "0");

  return `${year}-${month}`;
}

/* =========================================
   상태
========================================= */

function getDisplayStatus(
  item: Request
) {
  if (
    item.status === "DISPOSED"
  ) {
    return "폐기완료";
  }

  if (
    item.status === "COMPLETED" &&
    item.disposal_due_date
  ) {
    const currentMonth =
      getCurrentYearMonth();

    const disposalMonth =
      getYearMonth(
        item.disposal_due_date
      );

    if (
      currentMonth >=
      disposalMonth
    ) {
      return "폐기예정";
    }
  }

  if (
    item.status === "COMPLETED"
  ) {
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

  const [
    requests,
    setRequests,
  ] = useState<Request[]>([]);

  const [
    loading,
    setLoading,
  ] = useState(true);

  /* =======================================
     화면
  ======================================= */

  const [
    showForm,
    setShowForm,
  ] = useState(false);

  const [
    showResultForm,
    setShowResultForm,
  ] = useState(false);

  /* =======================================
     수정
  ======================================= */

  const [
    editingId,
    setEditingId,
  ] = useState<number | null>(
    null
  );

  /* =======================================
     분석결과 선택
  ======================================= */

  const [
    selectedId,
    setSelectedId,
  ] = useState<number | null>(
    null
  );

  /* =======================================
     기본정보
  ======================================= */

  const [
    name,
    setName,
  ] = useState("");

  const [
    lotNumber,
    setLotNumber,
  ] = useState("");

  const [
    supplier,
    setSupplier,
  ] = useState("");

  const [
    requestDate,
    setRequestDate,
  ] = useState("");

  /* =======================================
     비고
  ======================================= */

  const [
    analysisInfo,
    setAnalysisInfo,
  ] = useState("");

  /* =======================================
     합격 / 불합격
  ======================================= */

  const [
    resultStatus,
    setResultStatus,
  ] = useState("");

  /* =======================================
     메시지
  ======================================= */

  const [
    message,
    setMessage,
  ] = useState("");

  /* =======================================
     검색
  ======================================= */

  const [
    searchText,
    setSearchText,
  ] = useState("");

  const [
    searchField,
    setSearchField,
  ] = useState("name");

  /* =======================================
     정렬
  ======================================= */

  const [
    sortOption,
    setSortOption,
  ] = useState(
    "request-newest"
  );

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

    const {
      data,
      error,
    } = await supabase
      .from("analysis_requests")
      .select("*")
      .order(
        "created_at",
        {
          ascending: false,
        }
      );

    if (error) {
      setMessage(
        "불러오기 실패: " +
          error.message
      );
    } else {
      setRequests(
        (data || []) as Request[]
      );
    }

    setLoading(false);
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
    if (
      !name ||
      !lotNumber ||
      !requestDate
    ) {
      setMessage(
        "이름, LOT 번호, 의뢰일자는 필수입니다."
      );

      return;
    }

    /* =====================================
       수정
    ===================================== */

    if (
      editingId !== null
    ) {
      const {
        error,
      } = await supabase
        .from(
          "analysis_requests"
        )
        .update({
          name: name,

          lot_number:
            lotNumber,

          supplier:
            supplier || null,

          request_date:
            requestDate,

          // 비고
          analysis_info:
            analysisInfo || null,
        })
        .eq(
          "id",
          editingId
        );

      if (error) {
        setMessage(
          "수정 실패: " +
            error.message
        );

        return;
      }

      setMessage(
        "분석의뢰가 수정되었습니다."
      );
    }

    /* =====================================
       신규 저장
    ===================================== */

    else {
      const {
        error,
      } = await supabase
        .from(
          "analysis_requests"
        )
        .insert({
          name: name,

          lot_number:
            lotNumber,

          supplier:
            supplier || null,

          request_date:
            requestDate,

          // 비고
          analysis_info:
            analysisInfo || null,

          status:
            "PENDING",
        });

      if (error) {
        setMessage(
          "저장 실패: " +
            error.message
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
     분석결과 입력창
     
     의뢰 등록 때 작성한 비고를
     자동으로 불러옴
  ========================================= */

  function openResultForm(
    id: number
  ) {
    const selectedItem =
      requests.find(
        (item) =>
          item.id === id
      );

    if (!selectedItem) {
      setMessage(
        "분석의뢰 정보를 찾을 수 없습니다."
      );

      return;
    }

    setSelectedId(id);

    /*
     * 기존 비고 표시
     */
    setAnalysisInfo(
      selectedItem.analysis_info ||
        ""
    );

    /*
     * 판정은 새로 선택
     */
    setResultStatus("");

    setShowResultForm(
      true
    );

    setShowForm(false);

    setMessage("");
  }

  /* =========================================
     분석완료
========================================= */

  async function completeAnalysis() {
    if (
      selectedId === null
    ) {
      return;
    }

    if (!resultStatus) {
      setMessage(
        "합격 또는 불합격을 선택해주세요."
      );

      return;
    }

    const selectedItem =
      requests.find(
        (item) =>
          item.id ===
          selectedId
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

    const disposalDate =
      addFourMonths(
        selectedItem.request_date
      );

    const {
      error,
    } = await supabase
      .from(
        "analysis_requests"
      )
      .update({
        /*
         * 비고
         */
        analysis_info:
          analysisInfo || null,

        /*
         * 합격 / 불합격
         */
        result_status:
          resultStatus,

        /*
         * 분석완료일
         */
        analysis_completed_at:
          new Date().toISOString(),

        /*
         * 폐기예정일
         */
        disposal_due_date:
          disposalDate,

        /*
         * 상태
         */
        status:
          "COMPLETED",
      })
      .eq(
        "id",
        selectedId
      );

    if (error) {
      setMessage(
        "분석완료 처리 실패: " +
          error.message
      );

      return;
    }

    setShowResultForm(
      false
    );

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

  async function disposeRequest(
    id: number
  ) {
    const ok =
      window.confirm(
        "정말 폐기완료 처리하시겠습니까?"
      );

    if (!ok) {
      return;
    }

    const {
      error,
    } = await supabase
      .from(
        "analysis_requests"
      )
      .update({
        status:
          "DISPOSED",

        disposed_at:
          new Date().toISOString(),
      })
      .eq(
        "id",
        id
      );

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

  async function deleteRequest(
    id: number
  ) {
    const ok =
      window.confirm(
        "정말 이 분석의뢰를 삭제하시겠습니까?\n\n삭제하면 복구할 수 없습니다."
      );

    if (!ok) {
      return;
    }

    const {
      error,
    } = await supabase
      .from(
        "analysis_requests"
      )
      .delete()
      .eq(
        "id",
        id
      );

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
     
     비고도 수정
========================================= */

  function openEditForm(
    item: Request
  ) {
    setEditingId(
      item.id
    );

    setName(
      item.name
    );

    setLotNumber(
      item.lot_number
    );

    setSupplier(
      item.supplier || ""
    );

    setRequestDate(
      item.request_date
    );

    /*
     * 비고
     */
    setAnalysisInfo(
      item.analysis_info ||
        ""
    );

    setShowForm(true);

    setShowResultForm(
      false
    );

    setMessage("");
  }

  /* =========================================
     복사
     
     기존 의뢰일자를 그대로 복사
     비고도 그대로 복사
========================================= */

  function openCopyForm(
    item: Request
  ) {
    /*
     * 신규 등록으로 처리
     */
    setEditingId(null);

    /*
     * 이름
     */
    setName(
      item.name
    );

    /*
     * LOT
     */
    setLotNumber(
      item.lot_number
    );

    /*
     * 공급처
     */
    setSupplier(
      item.supplier || ""
    );

    /*
     * ★ 기존 의뢰일자 그대로
     *
     * 오늘 날짜로 바꾸지 않음
     */
    setRequestDate(
      item.request_date
    );

    /*
     * ★ 기존 비고 그대로
     */
    setAnalysisInfo(
      item.analysis_info ||
        ""
    );

    setShowForm(true);

    setShowResultForm(
      false
    );

    setMessage(
      "기존 의뢰 내용을 복사했습니다. 필요한 내용을 수정한 후 저장하세요."
    );
  }

  /* =========================================
     검색 + 정렬
     
     Supabase를 건드리지 않고
     화면에서만 검색 / 정렬
========================================= */

  const filteredAndSortedRequests =
    useMemo(() => {
      const keyword =
        searchText
          .trim()
          .toLowerCase();

      /*
       * 검색
       */

      let result =
        requests.filter(
          (item) => {
            /*
             * 검색어가 없으면
             * 전체 표시
             */
            if (!keyword) {
              return true;
            }

            const status =
              getDisplayStatus(
                item
              );

            let targetText =
              "";

            switch (
              searchField
            ) {
              /*
               * 이름
               */
              case "name":
                targetText =
                  item.name;
                break;

              /*
               * LOT
               */
              case "lot":
                targetText =
                  item.lot_number;
                break;

              /*
               * 공급처
               */
              case "supplier":
                targetText =
                  item.supplier ||
                  "";
                break;

              /*
               * 의뢰일자
               */
              case "request_date":
                targetText =
                  item.request_date;
                break;

              /*
               * 비고
               */
              case "note":
                targetText =
                  item.analysis_info ||
                  "";
                break;

              /*
               * 판정
               */
              case "result":
                targetText =
                  item.result_status ||
                  "";
                break;

              /*
               * 상태
               */
              case "status":
                targetText =
                  status;
                break;

              /*
               * 전체
               */
              case "all":
                targetText = [
                  item.name,
                  item.lot_number,
                  item.supplier ||
                    "",
                  item.request_date,
                  item.analysis_info ||
                    "",
                  item.result_status ||
                    "",
                  status,
                ].join(" ");

                break;

              default:
                targetText =
                  item.name;
            }

            return targetText
              .toLowerCase()
              .includes(
                keyword
              );
          }
        );

      /*
       * 정렬
       */

      result.sort(
        (a, b) => {
          switch (
            sortOption
          ) {
            /*
             * 최신 의뢰일자
             */
            case "request-newest":
              return (
                new Date(
                  b.request_date
                ).getTime() -
                new Date(
                  a.request_date
                ).getTime()
              );

            /*
             * 오래된 의뢰일자
             */
            case "request-oldest":
              return (
                new Date(
                  a.request_date
                ).getTime() -
                new Date(
                  b.request_date
                ).getTime()
              );

            /*
             * 이름순
             */
            case "name-asc":
              return a.name.localeCompare(
                b.name,
                "ko"
              );

            /*
             * LOT 순
             */
            case "lot-asc":
              return a.lot_number.localeCompare(
                b.lot_number
              );

            /*
             * 상태순
             */
            case "status":
              return getDisplayStatus(
                a
              ).localeCompare(
                getDisplayStatus(
                  b
                ),
                "ko"
              );

            /*
             * 폐기예정월 빠른 순
             */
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

            /*
             * 폐기예정월 늦은 순
             */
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
        }
      );

      return result;
    }, [
      requests,
      searchText,
      searchField,
      sortOption,
    ]);

  /* =========================================
     통계
========================================= */

  const pending =
    requests.filter(
      (item) =>
        getDisplayStatus(
          item
        ) === "분석대기"
    ).length;

  const completed =
    requests.filter(
      (item) =>
        getDisplayStatus(
          item
        ) === "분석완료"
    ).length;

  const disposal =
    requests.filter(
      (item) =>
        getDisplayStatus(
          item
        ) === "폐기예정"
    ).length;

  const disposed =
    requests.filter(
      (item) =>
        getDisplayStatus(
          item
        ) === "폐기완료"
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

      {/* =====================================
          헤더
      ===================================== */}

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

        {/* =====================================
            통계
        ===================================== */}

        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">

          <Stat
            title="전체 의뢰"
            value={
              requests.length
            }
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

        <div className="mt-8 flex items-center justify-between">

          <h2 className="text-xl font-bold">
            분석의뢰 목록
          </h2>

          <button
            onClick={() => {
              clearForm();

              setShowForm(
                !showForm
              );

              setShowResultForm(
                false
              );

              setMessage("");
            }}
            className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
          >
            + 분석의뢰 등록
          </button>

        </div>

        {/* =====================================
            검색 + 정렬
        ===================================== */}

        <div className="mt-5 rounded-xl bg-white p-5 shadow">

          <div className="grid grid-cols-1 gap-4 md:grid-cols-[180px_1fr_260px]">

            {/* 검색 항목 */}

            <div>

              <label className="mb-2 block text-sm font-medium text-gray-700">
                🔍 검색 항목
              </label>

              <select
                value={
                  searchField
                }
                onChange={(e) => {
                  setSearchField(
                    e.target
                      .value
                  );

                  /*
                   * 검색항목 변경 시
                   * 검색어 초기화
                   */
                  setSearchText(
                    ""
                  );
                }}
                className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500"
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

            {/* 검색어 */}

            <div>

              <label className="mb-2 block text-sm font-medium text-gray-700">
                검색어
              </label>

              <div className="relative">

                <input
                  type="text"
                  value={
                    searchText
                  }
                  onChange={(
                    e
                  ) =>
                    setSearchText(
                      e.target
                        .value
                    )
                  }
                  placeholder={
                    searchField ===
                    "name"
                      ? "이름을 입력하세요"
                      : searchField ===
                        "lot"
                      ? "LOT 번호를 입력하세요"
                      : searchField ===
                        "supplier"
                      ? "공급처를 입력하세요"
                      : searchField ===
                        "request_date"
                      ? "예: 2026-08"
                      : searchField ===
                        "note"
                      ? "비고를 입력하세요"
                      : searchField ===
                        "result"
                      ? "합격 또는 불합격"
                      : searchField ===
                        "status"
                      ? "분석대기 / 분석완료 / 폐기예정 / 폐기완료"
                      : "검색어를 입력하세요"
                  }
                  className="w-full rounded-lg border border-gray-300 px-4 py-3 pr-20 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />

                {searchText && (
                  <button
                    onClick={() =>
                      setSearchText(
                        ""
                      )
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded bg-gray-100 px-3 py-1 text-xs text-gray-600 hover:bg-gray-200"
                  >
                    초기화
                  </button>
                )}

              </div>

            </div>

            {/* 정렬 */}

            <div>

              <label className="mb-2 block text-sm font-medium text-gray-700">
                ↕️ 정렬
              </label>

              <select
                value={
                  sortOption
                }
                onChange={(
                  e
                ) =>
                  setSortOption(
                    e.target
                      .value
                  )
                }
                className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500"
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

          </div>

          {/* 검색 결과 수 */}

          <div className="mt-4 flex items-center justify-between border-t pt-4 text-sm text-gray-500">

            <span>
              전체{" "}

              <strong className="text-gray-900">
                {
                  requests.length
                }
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

        {/* =====================================
            메시지
        ===================================== */}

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

              {editingId !==
              null
                ? "✏️ 분석의뢰 수정"
                : "➕ 새로운 분석의뢰"}

            </h3>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">

              {/* 이름 */}

              <Input
                label="이름 *"
                value={name}
                onChange={
                  setName
                }
                placeholder="시료명"
              />

              {/* LOT */}

              <Input
                label="LOT 번호 *"
                value={
                  lotNumber
                }
                onChange={
                  setLotNumber
                }
                placeholder="LOT-000"
              />

              {/* 공급처 */}

              <Input
                label="공급처"
                value={
                  supplier
                }
                onChange={
                  setSupplier
                }
                placeholder="공급처"
              />

              {/* 의뢰일자 */}

              <Input
                label="의뢰일자 *"
                type="date"
                value={
                  requestDate
                }
                onChange={
                  setRequestDate
                }
              />

              {/* 비고 */}

              <Input
                label="비고"
                value={
                  analysisInfo
                }
                onChange={
                  setAnalysisInfo
                }
                placeholder="비고"
              />

            </div>

            {/* 버튼 */}

            <div className="mt-5 flex justify-end gap-2">

              <button
                onClick={() => {
                  clearForm();

                  setShowForm(
                    false
                  );
                }}
                className="rounded-lg bg-gray-200 px-5 py-3 hover:bg-gray-300"
              >
                취소
              </button>

              <button
                onClick={
                  addRequest
                }
                className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700"
              >
                {editingId !==
                null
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
          <div className="mt-5 rounded-xl border-2 border-green-400 bg-white p-6 shadow">

            <h3 className="mb-5 text-lg font-bold">
              🔬 분석결과 입력
            </h3>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

              {/* 합격 / 불합격 */}

              <div>

                <label className="mb-2 block text-sm font-medium">
                  판정 *
                </label>

                <select
                  value={
                    resultStatus
                  }
                  onChange={(
                    e
                  ) =>
                    setResultStatus(
                      e.target
                        .value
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

              {/* 비고 */}

              <Input
                label="비고"
                value={
                  analysisInfo
                }
                onChange={
                  setAnalysisInfo
                }
                placeholder="비고"
              />

            </div>

            <p className="mt-4 text-sm text-gray-500">

              ※ 의뢰 등록 때 입력한 비고가
              자동으로 표시됩니다.

              <br />

              ※ 필요하면 이 화면에서
              비고를 수정할 수 있습니다.

              <br />

              ※ 폐기예정월은 분석완료일이 아니라
              <strong>
                {" "}
                의뢰일 기준 4개월 후
              </strong>
              로 자동 계산됩니다.

            </p>

            <div className="mt-5 flex justify-end gap-2">

              <button
                onClick={() => {
                  setShowResultForm(
                    false
                  );

                  setSelectedId(
                    null
                  );

                  setAnalysisInfo(
                    ""
                  );

                  setResultStatus(
                    ""
                  );
                }}
                className="rounded-lg bg-gray-200 px-5 py-3 hover:bg-gray-300"
              >
                취소
              </button>

              <button
                onClick={
                  completeAnalysis
                }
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

            <table className="w-full min-w-[1100px] text-sm">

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
                    의뢰일자
                  </th>

                  <th className="px-4 py-4 text-left">
                    판정
                  </th>

                  <th className="px-4 py-4 text-left">
                    비고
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

                {filteredAndSortedRequests.map(
                  (item) => {

                    const status =
                      getDisplayStatus(
                        item
                      );

                    return (
                      <tr
                        key={
                          item.id
                        }
                        className="border-b hover:bg-gray-50"
                      >

                        {/* 상태 */}

                        <td className="px-4 py-4">

                          <Status
                            status={
                              status
                            }
                          />

                        </td>

                        {/* 이름 */}

                        <td className="px-4 py-4 font-medium">

                          {
                            item.name
                          }

                        </td>

                        {/* LOT */}

                        <td className="px-4 py-4">

                          {
                            item.lot_number
                          }

                        </td>

                        {/* 공급처 */}

                        <td className="px-4 py-4">

                          {item.supplier ||
                            "-"}

                        </td>

                        {/* 의뢰일자 */}

                        <td className="px-4 py-4">

                          {
                            item.request_date
                          }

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

                        {/* 비고 */}

                        <td className="max-w-[300px] px-4 py-4">

                          <div className="whitespace-pre-wrap break-words">

                            {
                              item.analysis_info ||
                              "-"
                            }

                          </div>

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
                                openCopyForm(
                                  item
                                )
                              }
                              className="rounded bg-blue-500 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-600"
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

            <div className="p-10 text-center text-gray-500">

              {searchText ? (
                <>
                  <p className="font-medium">
                    검색 결과가 없습니다.
                  </p>

                  <p className="mt-2 text-sm">
                    다른 검색어를 입력해보세요.
                  </p>
                </>
              ) : (
                "등록된 분석의뢰가 없습니다."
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

  onChange: (
    value: string
  ) => void;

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
        placeholder={
          placeholder
        }
        onChange={(e) =>
          onChange(
            e.target.value
          )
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
    blue:
      "border-blue-500",

    yellow:
      "border-yellow-500",

    green:
      "border-green-500",

    red:
      "border-red-500",

    gray:
      "border-gray-400",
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
