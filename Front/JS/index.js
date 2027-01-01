import sheetParser from "./sheetParser.js";

document.addEventListener('DOMContentLoaded', () => {
    const supabaseC = window.supabase.createClient(
        "https://ymsyjydtpfvckmfrluvj.supabase.co",
        "sb_publishable_DF1WMDX9qH_FgtXFllllrw_GFuQnrsD",
    );

    const escolaSelecionada = document.getElementById('escolaSelecionada');
    const selectBtn = document.getElementById('selectBtn');
    const selectedContent = document.getElementById('selectedContent');
    const optionsList = document.getElementById('optionsList');

    const mobileSchool = document.getElementById('mobileSchool');
    const mobileSchoolBtn = document.getElementById('mobileSchoolBtn');
    const mobileSchoolList = document.getElementById('mobileSchoolList');
    const mobileSchoolName = document.getElementById('mobileSchoolName');

    function fecharDropdowns() {
        optionsList.classList.remove('open');
        selectBtn.classList.remove('open');
        mobileSchool?.classList.remove('open');
    };

    selectBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        optionsList.classList.toggle('open');
        selectBtn.classList.toggle('open');
    });

    mobileSchoolBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        mobileSchool.classList.toggle('open');
    });

    document.addEventListener('click', (e) => {
        if (!selectBtn.contains(e.target)) {
            optionsList.classList.remove('open');
            selectBtn.classList.remove('open');
        };

        if (mobileSchool && !mobileSchool.contains(e.target)) {
            mobileSchool.classList.remove('open');
        };
    });

    function aplicarEscolaSelecionada(escola) {
        escolaSelecionada.value = escola.nome;

        selectedContent.innerHTML = `
            <img src="${escola.emblema}" alt="${escola.nome}"/>
            <span>${escola.nome}</span>
        `;

        if (mobileSchoolName) {
            mobileSchoolName.textContent = escola.nome;
            mobileSchoolName.title = escola.nome;
            mobileSchoolName.classList.remove('is-empty');
        }

        [optionsList, mobileSchoolList].forEach((lista) => {
            lista?.querySelectorAll('.option').forEach((option) => {
                option.classList.toggle('selected', option.dataset.value === escola.nome);
            });
        });
    };

    function criarOpcaoEscola(escola) {
        const option = document.createElement('div');
        option.classList.add('option');
        option.dataset.value = escola.nome;

        option.innerHTML = `
            <img src="${escola.emblema}" alt="${escola.nome}"/>
            <span>${escola.nome}</span>
        `;

        option.addEventListener('click', async () => {
            aplicarEscolaSelecionada(escola);
            localStorage.setItem('escola', JSON.stringify(escola));
            fecharDropdowns();
            await loadDatabase(escola.nome);
        });

        return option;
    };

    async function loadSchools(escolas) {
        optionsList.innerHTML = '';
        if (mobileSchoolList) mobileSchoolList.innerHTML = '';

        const nomes = Array.isArray(escolas) ? escolas : [escolas];

        if (nomes.length === 0 || nomes.some((nome) => !nome)) {
            console.warn('Nenhuma escola vinculada ao usuário.');
            return;
        };

        const { data, error } = await supabaseC.from("escolas").select("*").in('nome', nomes);

        if (error) {
            console.error('Erro ao carregar as informações das escolas:', error.message, error.details, error.hint);
            selectedContent.innerHTML = '<span>Erro ao carregar escolas</span>';
            if (mobileSchoolName) mobileSchoolName.textContent = 'Erro ao carregar escolas';
            return;
        };

        const escolasCarregadas = (data ?? []).map((d) => {
            const { data: emblemaData } = supabaseC.storage
                .from("codeReaderImgFiles")
                .getPublicUrl(`${d.emblema}`);

            return { nome: d.nome, emblema: emblemaData.publicUrl };
        });

        escolasCarregadas.forEach((escola) => {
            optionsList.appendChild(criarOpcaoEscola(escola));
            mobileSchoolList?.appendChild(criarOpcaoEscola(escola));
        });

        const salva = localStorage.getItem('escola') ? JSON.parse(localStorage.getItem('escola')) : null;
        const escolaSalva = salva
            ? escolasCarregadas.find((escola) => escola.nome === salva.nome)
            : null;

        if (escolaSalva) {
            aplicarEscolaSelecionada(escolaSalva);
            await loadDatabase(escolaSalva.nome);
        };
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
    };

    const editModal = document.getElementById('editObjModal');

    const editObjNameInput = document.getElementById('editObjName');
    const editObjCodeInput = document.getElementById('editObjCode');
    const editObjLocalInput = document.getElementById('editObjLocal');
    const editObjStateInput = document.getElementById('editObjState');
    const editObjSchoolInput = document.getElementById('editObjSchool');

    const editOverlayPhoto = document.getElementById('edit-overlay__photo');
    const photoInput = document.createElement("input");

    const errorEditSpan = document.getElementById('errorEditSpan');

    const checkIcon = document.getElementById('checkIcon');
    const loaderEditIcon = document.getElementById('loaderEditIcon');
    const editObjSaveText = document.getElementById('editObjSaveText');

    photoInput.type = "file";
    photoInput.accept = "image/*";
    photoInput.capture = "environment";
    photoInput.style.display = "none";
    document.body.appendChild(photoInput);

    const editObjPendenciaBadge = document.getElementById('editObjPendencia');
    const editObjImage = document.getElementById('editObjImage');
    const imageText = document.getElementById('image-text');

    const editObjSaveBtn = document.getElementById('editObjSave');

    editObjLocalInput.addEventListener('input', () => {
        const currentLocalText = editObjLocalInput.value;

        if (currentLocalText == '' || currentLocalText == 'Não informado') {
            errorEditSpan.textContent = 'Informe o local do objeto pra concluir.';
            errorEditSpan.style.display = 'inline-block';

            editObjSaveBtn.style = 'opacity: 0.5; cursor: not-allowed';
            editObjSaveBtn.disabled = true;

            return;
        };

        errorEditSpan.style.display = 'none';

        editObjSaveBtn.style = 'opacity: 1; cursor: pointer';
        editObjSaveBtn.disabled = false;
        editObjSaveBtn.title = 'Clique aqui para salvar as alterações';
    })

    editObjStateInput.addEventListener('change', (e) => {
        const currentSelectedState = editObjStateInput.value;

        if (currentSelectedState == 'Inservível' && !photoInput.files?.[0] && !editObjImage.src) {
            errorEditSpan.textContent = 'Objeto inservível precisa de foto pra concluir.';
            errorEditSpan.style.display = 'inline-block';

            editObjSaveBtn.style = 'opacity: 0.5; cursor: not-allowed';
            editObjSaveBtn.disabled = true;
            editObjSaveBtn.title = 'Carregue uma imagem'

            return;
        };

        errorEditSpan.style.display = 'none';

        editObjSaveBtn.style = 'opacity: 1; cursor: pointer';
        editObjSaveBtn.disabled = false;
        editObjSaveBtn.title = 'Clique aqui para salvar as alterações';
    });

    editOverlayPhoto.addEventListener('click', () => photoInput.click());

    photoInput.addEventListener("change", () => {
        const file = photoInput.files?.[0];
        const currentSelectedState = editObjStateInput.value;

        if (!file && currentSelectedState == 'Inservível') {
            errorEditSpan.textContent = 'Objeto inservível precisa de foto pra concluir.';
            errorEditSpan.style.display = 'inline-block';

            editObjSaveBtn.style = 'opacity: 0.5; cursor: not-allowed';
            editObjSaveBtn.disabled = true;
            editObjSaveBtn.title = 'Carregue uma imagem';

            return;
        };

        errorEditSpan.style.display = 'none';

        editObjSaveBtn.style = 'opacity: 1; cursor: pointer';
        editObjSaveBtn.disabled = false;
        editObjSaveBtn.title = 'Clique aqui para salvar as alterações';

        editObjImage.setAttribute('src', URL.createObjectURL(file));
        imageText.textContent = '';
    });

    editObjSaveBtn.addEventListener('click', async () => {
        if (editObjSaveBtn.disabled) return;

        const currentSelectedState = editObjStateInput.value;

        const objName = editObjNameInput.value ?? '';
        const objCode = editObjCodeInput.value ?? '';
        const objLocal = editObjLocalInput.value.trim() ?? '';
        const objState = editObjStateInput.value.trim() ?? '';
        const objShcool = editObjSchoolInput.value ?? '';

        let imgName = editObjImage.dataset.imageName;
        let imgUrl = editObjImage.src || 'Sem imagem';

        let photoFile = photoInput.files?.[0];

        if (!objLocal || objLocal == 'Não informado') {
            errorEditSpan.textContent = 'Informe o local do objeto pra concluir.';
            errorEditSpan.style.display = 'inline-block';

            editObjSaveBtn.style = 'opacity: 0.5; cursor: not-allowed';
            editObjSaveBtn.disabled = true;

            return;
        };

        if (currentSelectedState == 'Inservível' && !photoFile && !editObjImage.src) {
            errorEditSpan.textContent = 'Objeto inservível precisa de foto pra concluir.';
            errorEditSpan.style.display = 'inline-block';

            editObjSaveBtn.style = 'opacity: 0.5; cursor: not-allowed';
            editObjSaveBtn.disabled = true;
            editObjSaveBtn.title = 'Carregue uma imagem'

            return;
        };

        editObjSaveBtn.style = 'opacity: 0.5; cursor: not-allowed';
        editObjSaveBtn.disabled = true;
        editObjSaveBtn.title = 'Enviando...';

        if (checkIcon) checkIcon.style.display = 'none';
        if (loaderEditIcon) loaderEditIcon.style.display = 'inline-block';
        if (editObjSaveText) editObjSaveText.textContent = 'Enviando...';

        try {
            if (photoFile) {
                const extensao = photoFile.name.split('.').pop()?.toLowerCase() || 'jpg';
                imgName = `${objCode}-${Date.now()}.${extensao}`;

                if (imgName) {
                    await supabaseC.storage.from('codeReaderImgFiles').remove(`private/${imgName}`);
                };

                const { error: uploadError } = await supabaseC.storage.from('codeReaderImgFiles').upload(`private/${imgName}`, photoFile);

                if (uploadError) throw uploadError;

                const { data: publicUrl } = await supabaseC.storage.from('codeReaderImgFiles').getPublicUrl(`private/${imgName}`);

                imgUrl = publicUrl.publicUrl;
            };

            const pendencia = !((objLocal.trim() !== '' && objLocal !== 'Não informado') && (objState !== 'Inservível' || Boolean(photoFile || imgUrl)));

            const { error: updateError } = await supabaseC.from('ObjInfo').update({
                objLocal: objLocal,
                objState: objState,
                img_url: imgUrl,
                img_name: imgName,
                pendencia: pendencia,
                origem_leitura: tipo_escaneamento == 'scan' ? 'scan' : 'manual',
            }).eq("objCode", objCode);

            if (updateError) throw updateError;

            [
                editObjNameInput,
                editObjCodeInput,
                editObjLocalInput,
                editObjStateInput,
                editObjSchoolInput,
            ].forEach((input) => {
                input.value = '';
            });

            if (checkIcon) checkIcon.style.display = 'inline-block';
            if (loaderEditIcon) loaderEditIcon.style.display = 'none';
            if (editObjSaveText) editObjSaveText.textContent = 'Salvar alterações';

            editModal.classList.remove('active');

            const escola = escolaSelecionada?.value;
            if (escola) loadDatabase(escola, true, objCode);

            photoFile = null;
            imgUrl = null;
            imgName = null;

            errorEditSpan.textContent = '';
            errorEditSpan.style.display = 'none';

            editObjSaveBtn.style = 'opacity: 1; cursor: pointer';
            editObjSaveBtn.disabled = false;
            editObjSaveBtn.title = 'Clique aqui para salvar as alterações';
        } catch (err) {
            console.error("Erro ao enviar o objeto:", err);
            errorEditSpan.textContent = `Erro ao atualizar objeto: ${err}`;
            errorEditSpan.style.display = 'inline-block';
        }
    });

    editModal.addEventListener('click', (e) => {
        if (e.target == editModal) editModal.classList.remove('active');
    });

    [document.getElementById('editObjClose'), document.getElementById('editObjCancel')].forEach((btn) => {
        btn.addEventListener('click', () => editModal.classList.remove('active'));
    });

    let tipo_escaneamento;

    function openModal(name, code, local, state, school, pendencia, imgUrl, imgName, tipo) {
        editObjNameInput.value = name ?? '';
        editObjCodeInput.value = code ?? '';
        editObjLocalInput.value = local ?? '';
        editObjStateInput.value = state ?? '';
        editObjSchoolInput.value = school ?? '';

        tipo_escaneamento = tipo;

        editObjPendenciaBadge.textContent = pendencia ? 'Pendente' : 'Concluído';
        editObjPendenciaBadge.classList.add(pendencia ? 'badge-pendente' : 'badge-nao-pendente');

        if (imgUrl == 'Sem imagem' || imgUrl == null) {
            editObjImage.removeAttribute('src');
            imageText.textContent = 'Sem imagem. Clique aqui para tirar uma foto do objeto.';
        } else {
            editObjImage.src = imgUrl;
            editObjImage.dataset.imageName = imgName;
        };

        editModal.classList.add('active');
    };

    async function loadDatabase(schoolName, scroll = false, customCode) {
        let total = 0;
        let concluidos = 0;

        btnExportItem.style.display = 'none';

        [statSub, statSubPendentes, subConcluido].forEach((e) => {
            e.style.opacity = 1;
        });

        const { data, error } = await supabaseC.from('ObjInfo').select('*').eq('objSchool', schoolName);

        if (error) {
            console.error('Erro ao carregar os objetos da escola:', error.message, error.details, error.hint);
            return;
        };

        if (data) {
            dataTableBody.innerHTML = '';
            dataList.innerHTML = '';

            total = data.length;

            statTotal.textContent = 0;
            statPendentes.textContent = 0;
            statConcluido.textContent = 0;

            await data.forEach((d) => {
                if (!d.pendencia) concluidos += 1;

                var ih = null;

                ih = d.img_url != 'Sem imagem' ? `<img src="${d.img_url}" alt="Imagem do objeto" class="image_tumbnail"/>` : '📦';

                mobileRender(d, ih);

                const tr = document.createElement("tr");

                tr.dataset.tableCode = d.objCode;

                tr.innerHTML = `
                    <td class="objInfoTable">
                        <span class="table-item-emoji">${ih}</span>
                        <span class="table-item-name">${d.objName}</span>
                    </td>
                    <td>${d.objCode}</td>
                    <td>${d.objLocal}</td>
                    <td><span class="item-badge ${d.pendencia ? 'badge-pendente' : 'badge-nao-pendente'}">${d.pendencia ? 'Pendente' : 'Concluído'}</span></td>
                    <td>
                        <div class="table-actions">
                            <button class="btn-table redoBtn" title="Refazer vistoria" id="redoBtn" data-code="${d.objCode}" style="${d.pendencia ? 'display: none' : 'display: inline-block'}">
                                <i data-lucide="rotate-ccw"></i> Refazer
                            </button>
                            <button class="btn-table editBtn" title="Editar informações do objeto" id="editBtn" data-code="${d.objCode}">
                                <i data-lucide="pencil"></i> Editar
                            </button>
                        </div>
                    </td>
                `;

                const redoBtn = tr.querySelector('.redoBtn');

                redoBtn.addEventListener('click', () => {
                    const objCode = redoBtn.dataset.code;

                    if (!objCode) return;

                    btnConfirmRedo.dataset.code = objCode;
                    confirmObjName.textContent = d.objName || '';
                    confirmReModal.classList.add('active');
                });

                const editBtn = tr.querySelector('.editBtn');

                editBtn.addEventListener('click', () => {
                    const objCode = editBtn.dataset.code;

                    if (!objCode) return;

                    openModal(d.objName, d.objCode, d.objLocal, d.objState, d.objSchool, d.pendencia, d.img_url, d.img_name, d.origem_leitura);
                });

                dataTableBody.appendChild(tr);
                lucide.createIcons();

                if (d.pendencia) statPendentes.textContent = Number(statPendentes.textContent) + 1;
                if (!d.pendencia) statConcluido.textContent = Number(statConcluido.textContent) + 1;

                statTotal.textContent = Number(statTotal.textContent) + 1;
            });

            if (scroll && customCode) {
                const tr = document.querySelector(`tr[data-table-code="${customCode}"]`)

                tr.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center',
                    inline: 'nearest'
                });

                tr.classList.add('is-flashing');

                setTimeout(() => {
                    tr.classList.remove('is-flashing')
                }, 2500);
            };

            [statSub, statSubPendentes, subConcluido].forEach((e) => {
                e.style.opacity = 0;
            });

            if (total == concluidos && total > 0) {
                btnExportItem.style.display = 'inline-flex';
            }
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
    };

    document.querySelectorAll("aside [data-page]").forEach((item) => {
        item.addEventListener("click", () => showPage(item.dataset.page));
    });

    document.querySelectorAll(".bottom-nav [data-nav]").forEach((item) => {
        item.addEventListener("click", () => showPage(item.dataset.nav));
    });

    document.getElementById("goToScanner")?.addEventListener("click", () => showPage("scanner"));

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
        };
    });

    const btnAddItem = document.getElementById('btnAddItem');
    const btnAddItemDefaultIcon = document.getElementById('btnAddItemDefaultIcon');
    const btnAddItemLoaderIcon = document.getElementById('btnAddItemLoaderIcon');
    const btnAddItemText = document.getElementById('btnAddItemText');
    const fileInput = document.createElement('input');

    fileInput.type = "file";
    fileInput.accept = ".xlsx, .xls, .csv";
    fileInput.style.display = "none";
    document.body.appendChild(fileInput);

    btnAddItem.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', async () => {
        const file = fileInput.files?.[0];

        if (!file) return;

        btnAddItem.style = 'opacity: 0.5; cursor: not-allowed';
        btnAddItem.disabled = true;

        btnAddItemText.textContent = 'Enviando...'

        btnAddItemDefaultIcon.style.display = 'none';
        btnAddItemLoaderIcon.style.display = 'inline-block';

        const fileData = await sheetParser(file);
        await sendToDatabase(fileData);
    });

    function parseDateBR(valor) {
        if (!valor || valor === '-' || String(valor).trim() === '') return null;

        if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor;

        const partes = String(valor).split('/');
        if (partes.length === 3) {
            const [dia, mes, ano] = partes;
            return `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
        }

        return null;
    }

    async function sendToDatabase(fileData) {
        if (!Array.isArray(fileData)) {
            console.error('sendToDatabase esperava um Array, mas recebeu:', data);
            return;
        };

        const escola = escolaSelecionada?.value;

        fileData.forEach(async (d) => {
            const unidade_responsavel = d['UNIDADE RESPONSÁVEL'];
            const plaqueta = d['PLAQUETA'];
            const nome = d['DESCRIÇÃO PATRIMONIO'];
            const cedido_para = d['CEDIDO PARA'];
            const classe = d['CLASSE'];
            const data_aquisicao = d['DATA \nAQUISIÇÃO'];
            const data_cessao_inicio = d['DATA CESSÃO INICIO'];
            const data_cessao_fim = d['DATA CESSÃO FIM'];
            const tipo_incorporacao = d['TIPO \nINCORPORAÇÃO'];
            const valor_aquisicao = d['VALOR \nAQUISIÇÃO'];
            const valor_avaliacao = d['VALOR AVALIAÇÃO'];
            const valor_liquido = d['VALOR \nLÍQUIDO'];
            const situacao_atual = d['SITUAÇÃO ATUAL'];
            const nao_encontrado = d['NÃO ENCONTRADO'];
            const nao_encontrado_data = d['NÃO ENCONTRADO DATA'];
            const estado = d['ESTADO DE \nCONS'];
            const local = 'Não informado';
            const imagem = 'Sem imagem';
            const pendencia = true;

            const { data, error } = await supabaseC.from('ObjInfo').select('*').eq('objCode', plaqueta);

            if (error) {
                console.error('Erro ao carregar os objetos da escola:', error.message, error.details, error.hint);
                return;
            };

            if (!plaqueta || !String(plaqueta).trim()) return;

            if (data && data.length > 0) {
                const { error: error2 } = await supabaseC.from('ObjInfo').update({ pendencia: pendencia, objName: nome }).eq('objCode', plaqueta);

                if (error2) {
                    console.error('Erro ao atualizar os objetos da escola:', error2.message, error2.details, error2.hint);
                    return;
                };
            } else {
                const { error: error3 } = await supabaseC.from('ObjInfo').insert({
                    unidade_responsavel: unidade_responsavel,
                    objCode: plaqueta,
                    objName: nome,
                    cedido_para: cedido_para,
                    classe: classe,
                    objState: estado,
                    data_aquisicao: parseDateBR(data_aquisicao),
                    data_cessao_inicio: parseDateBR(data_cessao_inicio),
                    data_cessao_fim: parseDateBR(data_cessao_fim),
                    tipo_incorporacao: tipo_incorporacao,
                    valor_aquisicao: valor_aquisicao,
                    valor_avaliacao: valor_avaliacao,
                    valor_liquido: valor_liquido,
                    situacao_atual: situacao_atual,
                    nao_encontrado: nao_encontrado,
                    nao_encontrado_data: parseDateBR(nao_encontrado_data),
                    objLocal: local,
                    objSchool: escola,
                    img_url: imagem,
                    pendencia: pendencia
                });

                if (error3) {
                    console.error('Erro ao inserir os objetos da escola:', error3.message, error3.details, error3.hint);
                    return;
                };
            };
        });

        btnAddItem.style = 'opacity: 1; cursor: curor';
        btnAddItem.disabled = false;

        btnAddItemText.textContent = 'Enviado!'

        btnAddItemDefaultIcon.style.display = 'none';
        btnAddItemLoaderIcon.style.display = 'none';

        setTimeout(async () => {
            btnAddItemText.textContent = 'Importar base'

            btnAddItemDefaultIcon.style.display = 'inline-block';
            btnAddItemLoaderIcon.style.display = 'none';

            if (escola) await loadDatabase(escola);
        }, 2000);
    };


    const confirmReModal = document.getElementById('confirmRedoModal');
    const confirmObjName = document.getElementById('confirmObjName');
    const btnConfirmRedo = document.getElementById('btnConfirmRedo');
    const btnCancelRedo = document.getElementById('btnCancelRedo');

    confirmReModal.addEventListener('click', (e) => {
        if (e.target === confirmReModal) {
            confirmReModal.classList.remove('active');
        }
    });

    btnConfirmRedo.addEventListener('click', async () => {
        const objCode = btnConfirmRedo.dataset.code;

        if (!objCode) return;

        [btnConfirmRedo, btnCancelRedo].forEach((btn) => {
            btn.style = 'opacity: 0.5; cursor: not-allowed';
            btn.disabled = true;
        });

        btnConfirmRedo.querySelector('[data-lucide]').style.display = 'inline-block';

        const { error } = await supabaseC.from('ObjInfo').update({ pendencia: true }).eq('objCode', objCode);

        if (error) {
            console.error('Erro ao inserir os objetos da escola:', error.message, error.details, error.hint);
            confirmReModal.classList.remove('active');
            return;
        };

        [btnConfirmRedo, btnCancelRedo].forEach((btn) => {
            btn.style = 'opacity: 1; cursor: pointer';
            btn.disabled = false;
        });

        btnConfirmRedo.querySelector('[data-lucide]').style.display = 'none';

        btnConfirmRedo.dataset.code = '';

        confirmReModal.classList.remove('active');

        btnExportItem.style.display = 'none';

        await loadDatabase(escolaSelecionada?.value, true, objCode);
    });

    btnCancelRedo.addEventListener('click', () => {
        btnConfirmRedo.dataset.code = '';

        confirmReModal.classList.remove('active');
    });

    function validarValor(valor) {
        return valor === null ? "-" : valor;
    };

    const btnExportItem = document.getElementById('btnExportItem');
    let dados = [];

    btnExportItem.addEventListener('click', async () => {
        dados = []

        btnExportItem.querySelector('#btnExportItemDefaultIcon').style.display = 'none';
        btnExportItem.querySelector('#btnExportItemLoaderIcon').style.display = 'inline-block';

        btnExportItem.style = 'opacity: 0.5; cursor: not-allowed';
        btnExportItem.disabled = true;

        const { data, error } = await supabaseC.from('ObjInfo').select('*');

        if (error) {
            console.error('Erro ao buscar os objetos da escola:', error.message, error.details, error.hint);
            confirmReModal.classList.remove('active');
            return;
        };

        if (data) {
            data.forEach((d) => {
                if (d.objSchool !== escolaSelecionada?.value) return;

                const dadosObjeto = {
                    'UNIDADE RESPONSÁVEL': d.unidade_responsavel,
                    'PLAQUETA': d.objCode,
                    'DESCRIÇÃO PATRIMONIO': d.objName,
                    'CEDIDO PARA': validarValor(d.cedido_para),
                    'CLASSE': d.classe,
                    'ESTADO DE \nCONS': d.objState,
                    'DATA \nAQUISIÇÃO': d.data_aquisicao,
                    'DATA CESSÃO INICIO': validarValor(d.data_cessao_inicio),
                    'DATA CESSÃO FIM': validarValor(d.data_cessao_fim),
                    'TIPO \nINCORPORAÇÃO': d.tipo_incorporacao,
                    'VALOR \nAQUISIÇÃO': d.valor_aquisicao,
                    'VALRO AVALIAÇÃO': d.valor_avaliacao,
                    'VALOR \nLÍQUIDO': d.valor_liquido,
                    'SITUAÇÃO ATUAL': d.situacao_atual,
                    'NÃO ENCONTRADO': validarValor(d.nao_encontrado),
                    'NÃO ENCONTRADO DATA': validarValor(d.nao_encontrado_data),
                    'LINK IMAGEM': d.img_url,
                };

                dados.push(dadosObjeto);
            });

            const worksheet = XLSX.utils.json_to_sheet(dados);
            const workbook = XLSX.utils.book_new();

            XLSX.utils.book_append_sheet(workbook, worksheet, "Page 1");
            XLSX.writeFile(workbook, "relatorio_entidade_exportacao.xlsx");
        };

        btnExportItem.querySelector('#btnExportItemDefaultIcon').style.display = 'inline-block';
        btnExportItem.querySelector('#btnExportItemLoaderIcon').style.display = 'none';

        btnExportItem.style = 'opacity: 1; cursor: pointer';
        btnExportItem.disabled = false;
    });

    const dataSearch = document.getElementById('dataSearch');
    const dataSearchClear = document.getElementById('dataSearchClear');

    let currentFilter = 'todos';
    let termo = '';

    function aplicarFiltro() {
        const termoLower = termo.toLowerCase();

        document.querySelectorAll('#dataTableBody tr').forEach((tr) => {
            const texto = tr.textContent.toLowerCase();
            const textoBadge = tr.querySelector('.item-badge')?.textContent.toLowerCase() || '';

            // 2. Exceção para "todos" e 3. termo em minúsculo
            const passaFiltro = currentFilter === 'todos' || textoBadge.includes(currentFilter);
            const passaBusca = termoLower === '' || texto.includes(termoLower);

            tr.style.display = (passaFiltro && passaBusca) ? '' : 'none';
        });
    }

    dataSearch.addEventListener('input', () => {
        termo = dataSearch.value.trim();
        aplicarFiltro();
    });

    const dataFilterButtons = document.querySelectorAll('.data-filters button');

    dataFilterButtons.forEach((btn) => {
        btn.addEventListener('click', (e) => {
            currentFilter = e.currentTarget.dataset.filter.toLowerCase();

            dataFilterButtons.forEach((button) => {
                button.classList.remove('active');
            });

            document.querySelector(`.data-filters [data-filter="${currentFilter}"]`).classList.add('active');

            aplicarFiltro();
        });
    });

    const logoutBtn = document.getElementById('logoutBtn');

    logoutBtn.addEventListener('click', async () => {
        const { error } = await supabaseC.auth.signOut();

        if (error) {
            console.log(`Erro ao fazer logout: ${error}`);
            return;
        };

        await verifyLogin();
    });

    verifyLogin();
    lucide.createIcons();
});