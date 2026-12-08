document.addEventListener('DOMContentLoaded', () => {
    const supabaseC = supabase.createClient(
        "https://ymsyjydtpfvckmfrluvj.supabase.co",
        "sb_publishable_DF1WMDX9qH_FgtXFllllrw_GFuQnrsD",
    );

    const loginBtn = document.getElementById('loginBtn');
    const dashboardUrl = new URL('../HTML/index.html', window.location.href).href;

    loginBtn.addEventListener('click', async () => {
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
            window.location.replace(dashboardUrl);
        };
    })
});