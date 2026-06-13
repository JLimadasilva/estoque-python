let produtosCache = [];

document.addEventListener('DOMContentLoaded', () => {
    inicializarEventos();
    carregarDadosIniciais();
});

function inicializarEventos() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tabId = btn.getAttribute('data-tab');
            mudarAba(tabId);
        });
    });
    
    document.getElementById('form-movimentar').addEventListener('submit', movimentarEstoque);
    document.getElementById('form-cadastro').addEventListener('submit', cadastrarProduto);
    document.getElementById('form-editar').addEventListener('submit', salvarEdicao);
    document.getElementById('buscar-produto').addEventListener('input', filtrarProdutos);
    document.getElementById('filtro-produto-historico').addEventListener('change', carregarHistorico);
    
    const modal = document.getElementById('modal-editar');
    const closeBtn = document.querySelector('.close');
    closeBtn.onclick = () => modal.style.display = 'none';
    window.onclick = (e) => {
        if (e.target === modal) modal.style.display = 'none';
    };
}

function mudarAba(tabId) {
    document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    
    document.getElementById(`tab-${tabId}`).classList.add('active');
    document.querySelector(`.tab-btn[data-tab="${tabId}"]`).classList.add('active');
    
    if (tabId === 'produtos') carregarProdutos();
    else if (tabId === 'movimentar') carregarSelectProdutos();
    else if (tabId === 'historico') {
        carregarHistorico();
        carregarFiltroHistorico();
    }
}

async function carregarDadosIniciais() {
    await carregarProdutos();
    await carregarResumo();
    await carregarSelectProdutos();
}

async function carregarResumo() {
    try {
        const response = await fetch('/api/resumo');
        const resumo = await response.json();
        
        const cardsHtml = `
            <div class="card"><h3>Total de Produtos</h3><div class="valor">${resumo.total_produtos || 0}</div></div>
            <div class="card"><h3>Itens em Estoque</h3><div class="valor">${resumo.total_itens || 0}</div></div>
            <div class="card"><h3>Valor Total (R$)</h3><div class="valor">R$ ${(resumo.valor_total_estoque || 0).toFixed(2)}</div></div>
            <div class="card"><h3>Preço Médio (R$)</h3><div class="valor">R$ ${(resumo.preco_medio || 0).toFixed(2)}</div></div>
        `;
        document.getElementById('resumo-cards').innerHTML = cardsHtml;
    } catch (error) {
        console.error('Erro ao carregar resumo:', error);
    }
}

async function carregarProdutos() {
    try {
        const response = await fetch('/api/produtos');
        produtosCache = await response.json();
        exibirTabelaProdutos(produtosCache);
    } catch (error) {
        console.error('Erro ao carregar produtos:', error);
    }
}

function exibirTabelaProdutos(produtos) {
    const tbody = document.querySelector('#tabela-produtos tbody');
    tbody.innerHTML = '';
    
    if (produtos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center;">Nenhum produto cadastrado</td></tr>';
        return;
    }
    
    produtos.forEach(prod => {
        const row = tbody.insertRow();
        row.insertCell(0).textContent = prod.id;
        row.insertCell(1).textContent = prod.nome;
        row.insertCell(2).innerHTML = `<strong>${prod.quantidade}</strong>`;
        row.insertCell(3).textContent = prod.preco_custo ? `R$ ${parseFloat(prod.preco_custo).toFixed(2)}` : '-';
        row.insertCell(4).textContent = prod.preco_venda ? `R$ ${parseFloat(prod.preco_venda).toFixed(2)}` : '-';
        
        const acoesCell = row.insertCell(5);
        const btnEditar = document.createElement('button');
        btnEditar.textContent = '✏️';
        btnEditar.className = 'btn-editar';
        btnEditar.onclick = () => abrirModalEditar(prod);
        
        const btnExcluir = document.createElement('button');
        btnExcluir.textContent = '🗑️';
        btnExcluir.className = 'btn-excluir';
        btnExcluir.onclick = () => excluirProduto(prod.id);
        
        acoesCell.appendChild(btnEditar);
        acoesCell.appendChild(btnExcluir);
    });
}

function filtrarProdutos() {
    const busca = document.getElementById('buscar-produto').value.toLowerCase();
    const filtrados = produtosCache.filter(p => p.nome.toLowerCase().includes(busca));
    exibirTabelaProdutos(filtrados);
}

async function carregarSelectProdutos() {
    try {
        const response = await fetch('/api/produtos');
        const produtos = await response.json();
        
        const select = document.getElementById('produto-id');
        select.innerHTML = '<option value="">Selecione um produto</option>';
        produtos.forEach(prod => {
            const option = document.createElement('option');
            option.value = prod.id;
            option.textContent = `${prod.nome} (estoque: ${prod.quantidade})`;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('Erro ao carregar select:', error);
    }
}

async function movimentarEstoque(event) {
    event.preventDefault();
    
    const produto_id = document.getElementById('produto-id').value;
    const quantidade = parseInt(document.getElementById('quantidade').value);
    const tipo = document.querySelector('input[name="tipo"]:checked').value;
    
    if (!produto_id || !quantidade) {
        mostrarMensagem('mensagem-movimentar', 'Preencha todos os campos', 'erro');
        return;
    }
    
    try {
        const response = await fetch('/api/movimentar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ produto_id, quantidade, tipo })
        });
        
        const resultado = await response.json();
        
        if (response.ok) {
            mostrarMensagem('mensagem-movimentar', resultado.mensagem, 'sucesso');
            document.getElementById('form-movimentar').reset();
            document.querySelector('input[name="tipo"][value="entrada"]').checked = true;
            carregarProdutos();
            carregarSelectProdutos();
            carregarHistorico();
            carregarResumo();
        } else {
            mostrarMensagem('mensagem-movimentar', resultado.erro, 'erro');
        }
    } catch (error) {
        mostrarMensagem('mensagem-movimentar', 'Erro de conexão', 'erro');
    }
}

async function cadastrarProduto(event) {
    event.preventDefault();
    
    const nome = document.getElementById('nome').value;
    const preco_custo = parseFloat(document.getElementById('preco-custo').value) || null;
    const preco_venda = parseFloat(document.getElementById('preco-venda').value) || null;
    
    try {
        const response = await fetch('/api/produtos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nome, preco_custo, preco_venda })
        });
        
        const resultado = await response.json();
        
        if (response.ok) {
            mostrarMensagem('mensagem-cadastro', `Produto "${nome}" cadastrado!`, 'sucesso');
            document.getElementById('form-cadastro').reset();
            carregarProdutos();
            carregarSelectProdutos();
            carregarResumo();
        } else {
            mostrarMensagem('mensagem-cadastro', resultado.erro, 'erro');
        }
    } catch (error) {
        mostrarMensagem('mensagem-cadastro', 'Erro de conexão', 'erro');
    }
}

function abrirModalEditar(produto) {
    document.getElementById('editar-id').value = produto.id;
    document.getElementById('editar-nome').value = produto.nome;
    document.getElementById('editar-preco-custo').value = produto.preco_custo || '';
    document.getElementById('editar-preco-venda').value = produto.preco_venda || '';
    document.getElementById('modal-editar').style.display = 'block';
}

async function salvarEdicao(event) {
    event.preventDefault();
    
    const id = document.getElementById('editar-id').value;
    const nome = document.getElementById('editar-nome').value;
    const preco_custo = parseFloat(document.getElementById('editar-preco-custo').value) || null;
    const preco_venda = parseFloat(document.getElementById('editar-preco-venda').value) || null;
    
    try {
        const response = await fetch(`/api/produtos/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nome, preco_custo, preco_venda })
        });
        
        if (response.ok) {
            document.getElementById('modal-editar').style.display = 'none';
            carregarProdutos();
            carregarSelectProdutos();
            carregarResumo();
            mostrarMensagem('mensagem-cadastro', 'Produto atualizado!', 'sucesso');
        } else {
            const erro = await response.json();
            mostrarMensagem('mensagem-cadastro', erro.erro, 'erro');
        }
    } catch (error) {
        mostrarMensagem('mensagem-cadastro', 'Erro ao atualizar', 'erro');
    }
}

async function excluirProduto(id) {
    if (!confirm('Tem certeza que deseja excluir este produto?')) return;
    
    try {
        const response = await fetch(`/api/produtos/${id}`, { method: 'DELETE' });
        
        if (response.ok) {
            carregarProdutos();
            carregarSelectProdutos();
            carregarResumo();
            mostrarMensagem('mensagem-cadastro', 'Produto excluído!', 'sucesso');
        } else {
            const erro = await response.json();
            mostrarMensagem('mensagem-cadastro', erro.erro, 'erro');
        }
    } catch (error) {
        mostrarMensagem('mensagem-cadastro', 'Erro ao excluir', 'erro');
    }
}

async function carregarHistorico() {
    const produto_id = document.getElementById('filtro-produto-historico').value;
    let url = '/api/historico';
    if (produto_id) url += `?produto_id=${produto_id}`;
    
    try {
        const response = await fetch(url);
        const historico = await response.json();
        
        const tbody = document.querySelector('#tabela-historico tbody');
        tbody.innerHTML = '';
        
        if (historico.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" style="text-align: center;">Nenhuma movimentação registrada</td></tr>';
            return;
        }
        
        historico.forEach(mov => {
            const row = tbody.insertRow();
            row.insertCell(0).textContent = new Date(mov.data).toLocaleString();
            row.insertCell(1).textContent = mov.produto_nome;
            row.insertCell(2).innerHTML = mov.tipo === 'entrada' ? '📥 Entrada' : '📤 Saída';
            row.insertCell(3).textContent = mov.quantidade;
        });
    } catch (error) {
        console.error('Erro ao carregar histórico:', error);
    }
}

async function carregarFiltroHistorico() {
    try {
        const response = await fetch('/api/produtos');
        const produtos = await response.json();
        
        const select = document.getElementById('filtro-produto-historico');
        select.innerHTML = '<option value="">Todos os produtos</option>';
        produtos.forEach(prod => {
            const option = document.createElement('option');
            option.value = prod.id;
            option.textContent = prod.nome;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('Erro ao carregar filtro:', error);
    }
}

function mostrarMensagem(elementId, texto, tipo) {
    const div = document.getElementById(elementId);
    div.textContent = texto;
    div.className = `mensagem ${tipo}`;
    setTimeout(() => {
        div.textContent = '';
        div.className = 'mensagem';
    }, 3000);
}