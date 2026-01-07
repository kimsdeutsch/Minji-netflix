// TMDB API 설정
const API_KEY = 'd5bfc4050c11a11adda7f9b127a6dea2';
const API_BASE_URL = 'https://api.themoviedb.org/3';
const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';

// 현재 페이지 상태
let currentPage = 1;
const maxVisiblePages = 5; // 최대 표시할 페이지 번호 개수

// 현재 상영 중인 영화 가져오기
async function fetchNowPlayingMovies(page = 1) {
    try {
        const response = await fetch(
            `${API_BASE_URL}/movie/now_playing?api_key=${API_KEY}&language=ko-KR&page=${page}`
        );

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        return {
            results: data.results,
            totalPages: data.total_pages,
            currentPage: data.page
        };
    } catch (error) {
        console.error('영화 데이터를 가져오는 중 오류 발생:', error);
        throw error;
    }
}

// 영화 상세 정보 가져오기
async function fetchMovieDetails(movieId) {
    try {
        const [detailsResponse, creditsResponse, releaseDatesResponse] = await Promise.all([
            fetch(`${API_BASE_URL}/movie/${movieId}?api_key=${API_KEY}&language=ko-KR`),
            fetch(`${API_BASE_URL}/movie/${movieId}/credits?api_key=${API_KEY}&language=ko-KR`),
            fetch(`${API_BASE_URL}/movie/${movieId}/release_dates?api_key=${API_KEY}`)
        ]);

        const details = await detailsResponse.json();
        const credits = await creditsResponse.json();
        const releaseDates = await releaseDatesResponse.json();

        // 한국 관람등급 찾기
        let rating = '정보 없음';
        const krRelease = releaseDates.results?.find(r => r.iso_3166_1 === 'KR');
        if (krRelease && krRelease.release_dates && krRelease.release_dates.length > 0) {
            const certification = krRelease.release_dates[0].certification;
            if (certification) {
                rating = certification;
            }
        }

        // 감독 찾기
        const director = credits.crew?.find(person => person.job === 'Director');
        const directorName = director ? director.name : '정보 없음';

        // 주연 배우 찾기 (최대 3명)
        const mainCast = credits.cast?.slice(0, 3).map(actor => actor.name) || [];
        const castNames = mainCast.length > 0 ? mainCast.join(', ') : '정보 없음';

        // 개봉일 포맷팅
        const releaseDate = details.release_date 
            ? new Date(details.release_date).toLocaleDateString('ko-KR', { 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
            })
            : '정보 없음';

        return {
            releaseDate,
            director: directorName,
            cast: castNames,
            rating
        };
    } catch (error) {
        console.error('영화 상세 정보를 가져오는 중 오류 발생:', error);
        return {
            releaseDate: '정보 없음',
            director: '정보 없음',
            cast: '정보 없음',
            rating: '정보 없음'
        };
    }
}

// 영화 카드 생성
function createMovieCard(movie) {
    const card = document.createElement('div');
    card.className = 'movie-card';
    card.dataset.movieId = movie.id;

    const posterWrapper = document.createElement('div');
    posterWrapper.className = 'poster-wrapper';

    const poster = document.createElement('img');
    poster.className = 'movie-poster';
    
    // 포스터 이미지가 있는 경우
    if (movie.poster_path) {
        poster.src = `${IMAGE_BASE_URL}${movie.poster_path}`;
        poster.alt = movie.title;
    } else {
        // 포스터가 없는 경우 기본 이미지
        poster.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjMwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMjAwIiBoZWlnaHQ9IjMwMCIgZmlsbD0iIzMzMzMzMyIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTgiIGZpbGw9IiM4MDgwODAiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIj5ObyBJbWFnZTwvdGV4dD48L3N2Zz4=';
        poster.alt = '이미지 없음';
    }

    poster.onerror = function() {
        this.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjMwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMjAwIiBoZWlnaHQ9IjMwMCIgZmlsbD0iIzMzMzMzMyIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTgiIGZpbGw9IiM4MDgwODAiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIj5ObyBJbWFnZTwvdGV4dD48L3N2Zz4=';
    };

    // 호버 오버레이 생성
    const overlay = document.createElement('div');
    overlay.className = 'movie-overlay';
    overlay.innerHTML = '<div class="overlay-loading">정보를 불러오는 중...</div>';

    posterWrapper.appendChild(poster);
    posterWrapper.appendChild(overlay);

    const title = document.createElement('div');
    title.className = 'movie-title';
    title.textContent = movie.title;

    card.appendChild(posterWrapper);
    card.appendChild(title);

    // 호버 이벤트 추가
    let detailsLoaded = false;
    card.addEventListener('mouseenter', async () => {
        if (!detailsLoaded) {
            overlay.innerHTML = '<div class="overlay-loading">정보를 불러오는 중...</div>';
            const details = await fetchMovieDetails(movie.id);
            overlay.innerHTML = `
                <div class="overlay-content">
                    <div class="overlay-row">
                        <div class="overlay-item overlay-item-left">
                            <span class="overlay-label">개봉일:</span>
                            <span class="overlay-value">${details.releaseDate}</span>
                        </div>
                        <div class="overlay-item overlay-item-right">
                            <span class="overlay-label">관람등급:</span>
                            <span class="overlay-value">${details.rating}</span>
                        </div>
                    </div>
                    <div class="overlay-row">
                        <div class="overlay-item overlay-item-left">
                            <span class="overlay-label">감독:</span>
                            <span class="overlay-value">${details.director}</span>
                        </div>
                        <div class="overlay-item overlay-item-right">
                            <span class="overlay-label">주연:</span>
                            <span class="overlay-value">${details.cast}</span>
                        </div>
                    </div>
                </div>
            `;
            detailsLoaded = true;
        }
        overlay.style.opacity = '1';
    });

    card.addEventListener('mouseleave', () => {
        overlay.style.opacity = '0';
    });

    return card;
}

// 영화 목록 표시
function displayMovies(movies) {
    const container = document.getElementById('movies-container');
    
    // 로딩 상태 제거
    container.innerHTML = '';

    if (!movies || movies.length === 0) {
        container.innerHTML = '<div class="error">표시할 영화가 없습니다.</div>';
        return;
    }

    // 최대 25개까지만 표시 (5행 x 5열)
    const maxMovies = 25;
    const moviesToShow = movies.slice(0, maxMovies);

    // 각 영화에 대해 카드 생성 및 추가
    moviesToShow.forEach(movie => {
        const card = createMovieCard(movie);
        container.appendChild(card);
    });
}

// 페이지네이션 UI 업데이트
function updatePagination(currentPage, totalPages) {
    const pageNumbersContainer = document.getElementById('page-numbers');
    const prevBtn = document.getElementById('prev-btn');
    const nextBtn = document.getElementById('next-btn');

    // 이전/다음 버튼 상태 업데이트
    prevBtn.disabled = currentPage === 1;
    nextBtn.disabled = currentPage >= totalPages || currentPage >= maxVisiblePages;

    // 페이지 번호 생성
    pageNumbersContainer.innerHTML = '';
    
    // 표시할 페이지 범위 계산 (최대 5개)
    const startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    const endPage = Math.min(startPage + maxVisiblePages - 1, totalPages, maxVisiblePages);

    for (let i = startPage; i <= endPage && i <= maxVisiblePages; i++) {
        const pageBtn = document.createElement('button');
        pageBtn.className = 'page-number';
        pageBtn.textContent = i;
        
        if (i === currentPage) {
            pageBtn.classList.add('active');
        }

        pageBtn.addEventListener('click', () => {
            if (i !== currentPage) {
                loadPage(i);
            }
        });

        pageNumbersContainer.appendChild(pageBtn);
    }
}

// 특정 페이지 로드
async function loadPage(page) {
    const container = document.getElementById('movies-container');
    container.innerHTML = '<div class="loading">영화를 불러오는 중...</div>';

    try {
        const data = await fetchNowPlayingMovies(page);
        currentPage = data.currentPage;
        
        displayMovies(data.results);
        updatePagination(currentPage, data.totalPages);
        
        // 페이지 상단으로 스크롤
        window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
        container.innerHTML = '<div class="error">영화를 불러오는 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.</div>';
        console.error('페이지 로드 오류:', error);
    }
}

// 이전 페이지로 이동
function goToPrevPage() {
    if (currentPage > 1) {
        loadPage(currentPage - 1);
    }
}

// 다음 페이지로 이동
function goToNextPage() {
    if (currentPage < maxVisiblePages) {
        loadPage(currentPage + 1);
    }
}

// 페이지 로드 시 영화 데이터 가져오기
async function init() {
    // 이전/다음 버튼 이벤트 리스너 추가
    document.getElementById('prev-btn').addEventListener('click', goToPrevPage);
    document.getElementById('next-btn').addEventListener('click', goToNextPage);

    // 첫 페이지 로드
    await loadPage(1);
}

// 페이지 로드 완료 시 실행
document.addEventListener('DOMContentLoaded', init);

