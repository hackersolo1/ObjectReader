document.addEventListener('DOMContentLoaded', () => {
    const supabaseC = window.supabase.createClient(
        "https://ymsyjydtpfvckmfrluvj.supabase.co",
        "sb_publishable_DF1WMDX9qH_FgtXFllllrw_GFuQnrsD",
    );

    const escolaSelecionada = document.getElementById('escolaSelecionada');
    const selectBtn = document.getElementById('selectBtn');
    const selectedContent = document.getElementById('selectedContent');
    const optionsList = document.getElementById('optionsList');

    selectBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        optionsList.classList.toggle('open');
    });

    document.addEventListener('click', (e) => {
        const clickedElement = e.id;

        if (clickedElement !== 'selectBtn') optionsList.classList.remove('open');
    });

    async function loadSchools(escolas) {
        optionsList.innerHTML = '';

        const nomes = Array.isArray(escolas) ? escolas : [escolas];

        if (nomes.length === 0 || nomes.some((nome) => !nome)) {
            console.warn('Nenhuma escola vinculada ao usuário.');
            return;
        };

        nomes.forEach(async (nome) => {
            const { data, error } = await supabaseC.from("escolas").select("*").eq('nome', nome);

            if (error) {
                console.error('Erro ao carregar as informações das escolas:', error.message, error.details, error.hint);
                selectedContent.innerHTML = '<span>Erro ao carregar escolas</span>';
                return;
            };

            if (data) {
                const loadLocalShcool = localStorage.getItem('escola') ? JSON.parse(localStorage.getItem('escola')) : null;

                if (loadLocalShcool) {
                    const option = document.createElement('div');
                    const loadedSchoolInfo = loadLocalShcool;

                    option.classList.add('option');
                    option.dataset.value = loadedSchoolInfo.nome;

                    option.innerHTML = `
                        <img src="${loadedSchoolInfo.emblema}" alt="${loadedSchoolInfo.nome}"/>
                        <span>${loadedSchoolInfo.nome}</span>
                    `;

                    selectedContent.innerHTML = option.innerHTML;

                    option.addEventListener('click', async () => {
                        selectedContent.innerHTML = option.innerHTML;

                        const localSchool = {
                            nome: loadedSchoolInfo.nome,
                            emblema: loadedSchoolInfo.emblema
                        };

                        localStorage.setItem('escola', JSON.stringify(localSchool));
                        await loadDatabase(loadedSchoolInfo.nome)
                    });

                    await loadDatabase(loadedSchoolInfo.nome)
                };

                data.forEach((d) => {
                    const option = document.createElement('div');
                    const { data: emblemaData } = supabaseC.storage
                        .from("codeReaderImgFiles")
                        .getPublicUrl(`${d.emblema}`);
                    const emblemaUrl = emblemaData.publicUrl;

                    option.classList.add('option');
                    option.dataset.value = d.nome;

                    option.innerHTML = `
                        <img src="${emblemaUrl}" alt="${d.nome}"/>
                        <span>${d.nome}</span>
                    `;

                    optionsList.appendChild(option);

                    option.addEventListener('click', async () => {
                        selectedContent.innerHTML = option.innerHTML;

                        const localSchool = {
                            nome: d.nome,
                            emblema: emblemaUrl
                        };

                        localStorage.setItem('escola', JSON.stringify(localSchool));

                        loadDatabase(d.nome);
                    });
                });
            };
        });
    };

    async function verifyLogin() {
        const { data: { session } } = await supabaseC.auth.getSession();

        if (!session) {
            window.location.replace("login.html");
            return;
        }

        const { data, error } = await supabaseC.from('login').select('escola').eq('email', session.user.email);

        if (error) {
            console.error('Erro ao buscar as escolas do usuário:', error.message, error.details, error.hint);
            return;
        }

        await loadSchools((data ?? []).map((d) => d.escola));
    };

    const dataTableBody = document.getElementById('dataTableBody');
    const dataList = document.getElementById('dataList');
    const statTotal = document.getElementById('statTotal');
    const statPendentes = document.getElementById('statPendentes');
    const statConcluido = document.getElementById('statConcluido');
    const statSub = document.getElementById('statSub');
    const statSubPendentes = document.getElementById('statSubPendentes');
    const subConcluido = document.getElementById('subConcluido');

    function mobileRender(d, imagem) {
        const div = document.createElement('div');
        div.classList.add('recent-item', 'data-card');

        div.innerHTML = `
            <div class="item-img">${imagem}</div>
            <div class="item-info">
                <div class="item-name">${d.objName}</div>
                <div class="item-meta">${d.objLocal} · ${d.objState}</div>
            </div>
            <span class="item-badge ${d.pendencia ? 'badge-pendente' : 'badge-nao-pendente'}">
                ${d.pendencia ? 'Pendente' : 'Concluído'}
            </span>
        `;

        dataList.appendChild(div);
    }

    async function loadDatabase(schoolName) {
        [statSub, statSubPendentes, subConcluido].forEach((e) => {
            e.style.opacity = 1;
        })
        const { data, error } = await supabaseC.from('ObjInfo').select('*').eq('objSchool', schoolName);

        if (error) {
            console.error('Erro ao carregar os objetos da escola:', error.message, error.details, error.hint);
            return;
        }

        if (data) {
            dataTableBody.innerHTML = '';
            dataList.innerHTML = '';

            statTotal.textContent = 0;
            statPendentes.textContent = 0;
            statConcluido.textContent = 0;

            data.forEach((d) => {
                var ih = null;

                ih = d.img_url != 'Sem imagem' ? `<img src="${d.img_url}" alt="Imagem do objeto" class="image_tumbnail"/>` : '📦';

                mobileRender(d, ih);

                const tr = document.createElement("tr");

                tr.innerHTML = `
                    <td class="objInfoTable">
                        <span class="table-item-emoji">${ih}</span>
                        <span class="table-item-name">${d.objName}</span>
                    </td>
                    <td>${d.objCode}</td>
                    <td>${d.objLocal}</td>
                    <td><span class="item-badge ${d.pendencia ? 'badge-pendente' : 'badge-nao-pendente'}">${d.pendencia ? 'Pendente' : 'Concluído'}</span></td>
                `;

                dataTableBody.appendChild(tr);
                lucide.createIcons();

                if (d.pendencia) statPendentes.textContent = Number(statPendentes.textContent) + 1;
                if (!d.pendencia) statConcluido.textContent = Number(statConcluido.textContent) + 1;

                statTotal.textContent = Number(statTotal.textContent) + 1;
            });

            [statSub, statSubPendentes, subConcluido].forEach((e) => {
                e.style.opacity = 0;
            });
        };
    };

    const headerTitle = document.getElementById("headerTitle");

    function showPage(name) {
        if (!name) return;

        document.querySelectorAll(".app-wrapper .page").forEach((page) => {
            page.classList.toggle("active", page.dataset.page === name);
        });

        document.querySelectorAll("aside [data-page]").forEach((item) => {
            item.classList.toggle("active", item.dataset.page === name);
        });

        document.querySelectorAll(".bottom-nav [data-nav]").forEach((item) => {
            item.classList.toggle("active", item.dataset.nav === name);
        });

        if (headerTitle) headerTitle.innerText = name.toLowerCase();
        history.pushState({}, "", `#${name}`);
    }

    document.querySelectorAll("aside [data-page]").forEach((item) => {
        item.addEventListener("click", () => showPage(item.dataset.page));
    });

    document.querySelectorAll(".bottom-nav [data-nav]").forEach((item) => {
        item.addEventListener("click", () => showPage(item.dataset.nav));
    });

    document.getElementById("goToScanner")?.addEventListener("click", () => showPage("scanner"));

    // O scanner envia a pendência no Supabase; recarrega a tabela/lista da escola atual.
    document.addEventListener("objinfo:updated", () => {
        const escola = escolaSelecionada?.value;
        if (escola) loadDatabase(escola);
    });

    const headerAvatarIcon = document.getElementById("headerAvatarIcon");
    const headerAvatarImg = document.getElementById("headerAvatarImg");
    const heroGreeting = document.getElementById("heroGreeting");

    const AvatarIconBottom = document.getElementById("AvatarIconBottom");
    const AvatarImgBottom = document.getElementById("AvatarImgBottom");

    const userName = document.getElementById("userName");
    const userRole = document.getElementById("userRole");

    let userEmail = null;

    supabaseC.auth.onAuthStateChange((event, session) => {
        if (session && session.user) {
            const user = session.user;
            const userInfo = {
                id: user.id,
                email: user.email,
                name: user.user_metadata.full_name || user.user_metadata.name,
                avatar_url: user.user_metadata.avatar_url || user.user_metadata.picture,
            };

            userEmail = userInfo.email;

            document.getElementById("headerAvatarIcon").style.display = "none";
            document.getElementById("AvatarIconBottom").style.display = "none";

            heroGreeting.innerText = `Olá, ${userInfo.name}!`;

            if (userInfo.avatar_url) {
                headerAvatarIcon.style.display = "none";
                headerAvatarImg.style.display = "block";
                headerAvatarImg.src = userInfo.avatar_url;
                AvatarIconBottom.style.display = "none";
                AvatarImgBottom.style.display = "block";
                AvatarImgBottom.src = userInfo.avatar_url;
            }

            userName.textContent = userInfo.name;

        } else {
            heroGreeting.innerText = "Olá, visitante!";

            headerAvatarImg.style.display = "none";
            AvatarImgBottom.style.display = "none";

            document.getElementById("AvatarIconBottom").style.display = "block";

            userName.textContent = 'Olá, visitante!';
        }
    });

    verifyLogin();
    lucide.createIcons();
})