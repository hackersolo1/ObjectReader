document.addEventListener('DOMContentLoaded', () => {
    const supabaseC = supabase.createClient(
        "https://ymsyjydtpfvckmfrluvj.supabase.co",
        "sb_publishable_DF1WMDX9qH_FgtXFllllrw_GFuQnrsD",
    );

    const loginBtn = document.getElementById('loginBtn');
    const loginLoader = document.getElementById('loginLoader');
    const dashboardUrl = new URL('../HTML/index.html', window.location.href).href;

    loginBtn.addEventListener('click', async () => {
        loginBtn.style = 'opacity: 0.5; cursor: not-allowed';
        loginBtn.disabled = true;

        loginLoader.classList.add('is-visible');

        const { error } = await supabaseC.auth.signInWithOAuth({
            provider: "google",
            options: {
                redirectTo: dashboardUrl,
            },
        });
        if (error) {
            console.log(error);
        };
    });

    supabaseC.auth.onAuthStateChange(async (_event, session) => {
        if (session && session.user) {
            loginBtn.style = 'opacity: 1; cursor: pointer';
            loginBtn.disabled = false;

            loginLoader.classList.remove('is-visible');

            window.location.replace(dashboardUrl);
        };
    })
});